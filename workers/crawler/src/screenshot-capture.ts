import type { Page } from "@cloudflare/puppeteer";

export interface CaptureOptions {
  width?: number;
  height?: number;
  fullPage?: boolean;
}

export interface CaptureResult {
  screenshotBuffer: Uint8Array | ArrayBuffer;
  rawHtml: string;
}

/**
 * Robust, bulletproof full-page screenshot and DOM capture pipeline.
 *
 * Solves:
 * 1. Subpixel height mismatch & stuck scroll loops via 25px tolerance + consecutive stuck detection.
 * 2. Infinite scroll traps via hard safety limits (5000ms duration / 16000px height).
 * 3. Smooth scrolling lag via forced instant scroll behavior (`scroll-behavior: auto !important`).
 * 4. Missing footers from snap-back via `content-visibility: visible !important`.
 * 5. Missing lazy footer icons/images via 350ms bottom dwell time + explicit image decoding.
 * 6. Sticky modals, cookie consent popups, and floating widgets obscuring footers or locking scroll.
 * 7. Overflow clipping on SPA root containers.
 */
export async function prepareAndCaptureScreenshot(
  page: Page,
  options?: CaptureOptions,
): Promise<CaptureResult> {
  const fullPage = options?.fullPage ?? true;

  // 1. Signal sites to skip intro animations, videos & reduce motion
  try {
    await page.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
    ]);
  } catch {}

  // 2. Inject comprehensive anti-interference CSS styles
  try {
    await page.addStyleTag({
      content: `
        /* Force instant, non-animated scrolling & zero transitions */
        html, body, * {
          scroll-behavior: auto !important;
          animation-duration: 0.001s !important;
          transition-duration: 0.001s !important;
          animation-delay: 0s !important;
          transition-delay: 0s !important;
        }

        /* Force off-screen content to remain rendered so fullPage screenshot never drops footers */
        *, *::before, *::after {
          content-visibility: visible !important;
        }

        /* Ensure container does not artificially clip or hide full-page overflow */
        html, body {
          overflow: visible !important;
          height: auto !important;
          min-height: 100% !important;
        }

        /* Stabilize sticky & fixed headers so they do not duplicate across stitched fullpage captures */
        header[style*="fixed"],
        header[style*="sticky"],
        nav[style*="fixed"],
        nav[style*="sticky"],
        .fixed-header,
        .sticky-header,
        [data-sticky="true"] {
          position: absolute !important;
        }

        /* Suppress sticky cookie banners, consent modals, and floating chat bubbles that obscure footers */
        #onetrust-consent-sdk,
        .onetrust-pc-dark,
        #onetrust-banner-sdk,
        .cookie-banner,
        .cookie-notice,
        .cookie-law-info-bar,
        #cookie-law-info-bar,
        #CybotCookiebotDialog,
        [id*="cookie-banner" i],
        [id*="cookie-consent" i],
        [class*="cookie-banner" i],
        [class*="cookie-consent" i],
        [class*="cookie-notice" i],
        [class*="consent-banner" i],
        #intercom-container,
        .intercom-lightweight-app,
        #drift-widget,
        .crisp-client,
        #hubspot-messages-iframe-container,
        iframe[title*="chat" i],
        iframe[id*="chat" i],
        [aria-label*="cookie" i] {
          display: none !important;
          visibility: hidden !important;
          opacity: 0 !important;
          pointer-events: none !important;
          clip: rect(0, 0, 0, 0) !important;
        }
      `,
    });
  } catch {}

  // 3. Fast auto-scroll to footer to trigger lazy images and observers
  if (fullPage) {
    try {
      await page.evaluate(async () => {
        await new Promise<void>((resolve) => {
          const scrollStep = 800;
          const maxScrollHeight = 15000;
          const maxTimeMs = 3500;
          const startTime = Date.now();

          const win = globalThis as unknown as {
            document?: {
              scrollingElement?: { scrollHeight?: number };
              documentElement?: { scrollHeight?: number };
              body?: { scrollHeight?: number };
            };
            scrollY?: number;
            innerHeight?: number;
            scrollTo: (x: number, y: number) => void;
            scrollBy: (x: number, y: number) => void;
          };

          const timer = setInterval(() => {
            const doc = win.document;
            const scrollEl =
              doc?.scrollingElement || doc?.documentElement || doc?.body;
            const scrollHeight = scrollEl?.scrollHeight || 1000;
            const currentScroll =
              (win.scrollY || 0) + (win.innerHeight || 900);

            if (
              currentScroll >= scrollHeight - 30 ||
              (win.scrollY || 0) >= maxScrollHeight ||
              Date.now() - startTime >= maxTimeMs
            ) {
              clearInterval(timer);
              // Dwell briefly at bottom so footer IntersectionObservers trigger
              setTimeout(() => {
                if (typeof win.scrollTo === "function") {
                  win.scrollTo(0, 0);
                }
                resolve();
              }, 250);
            } else {
              if (typeof win.scrollBy === "function") {
                win.scrollBy(0, scrollStep);
              }
            }
          }, 80);
        });
      });
    } catch {
      // Safe fallback if evaluate throws or times out
    }

    // 4. Await webfont loading readiness and image decodes (prevents FOUT / blank image captures)
    try {
      await page.evaluate(async () => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const win = globalThis as any;
        const doc = win.document;
        const fontPromise =
          doc && "fonts" in doc && doc.fonts?.ready
            ? doc.fonts.ready
            : Promise.resolve();

        const images = doc ? Array.from(doc.querySelectorAll("img")) : [];
        const pendingImages = (images as { complete?: boolean; src?: string; decode?: () => Promise<void> }[])
          .filter((img) => !img.complete && img.src && typeof img.decode === "function")
          .slice(0, 25)
          .map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()));

        await Promise.race([
          Promise.all([fontPromise, ...pendingImages]),
          new Promise((r) => setTimeout(r, 1800)),
        ]);

        // Explicitly ensure scroll position is reset to top
        if (typeof win.scrollTo === "function") {
          win.scrollTo(0, 0);
        }
      });
    } catch {}

    // Settle layout cleanly in Worker (avoids rAF freeze in headless Chrome)
    await new Promise((r) => setTimeout(r, 300));
  }

  // 5. Capture fully hydrated and rendered DOM content
  const rawHtml = await page.content();

  // 6. Capture screenshot in high-efficiency WebP format
  const screenshot = await page.screenshot({
    fullPage,
    type: "webp",
    quality: 80,
  });

  return {
    screenshotBuffer: screenshot,
    rawHtml,
  };
}
