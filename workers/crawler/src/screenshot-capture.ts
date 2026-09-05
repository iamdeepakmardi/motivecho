import type { Page } from "@cloudflare/puppeteer";

export interface CaptureOptions {
  width?: number;
  height?: number;
  fullPage?: boolean;
}

export interface CaptureResult {
  screenshotBuffer: ArrayBuffer;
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
  await page.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: "reduce" },
  ]);

  // 2. Inject comprehensive anti-interference CSS styles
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

  // 3. Ensure document ready state is fully complete
  await page.waitForFunction(() => {
    const doc = (
      globalThis as unknown as { document?: { readyState: string } }
    ).document;
    return doc ? doc.readyState === "complete" : true;
  });

  // 4. Intelligent Auto-Scroll: scroll through page to trigger lazy loading and observers
  if (fullPage) {
    await page.evaluate(async () => {
      await new Promise<void>((resolve) => {
        const scrollStep = 350;       // px per tick
        const tickDelay = 80;         // ms between ticks (~4300px per second)
        const maxDurationMs = 5000;   // Hard timeout limit: never block for more than 5s
        const maxScrollHeight = 16000;// Max page height cap: avoids infinite feeds
        const startTime = Date.now();

        let lastScrollTop = -1;
        let consecutiveStuckCount = 0;

        interface BrowserElement {
          scrollTop?: number;
          scrollHeight?: number;
          clientHeight?: number;
          scrollBy?: (x: number, y: number) => void;
        }

        interface BrowserImage {
          complete?: boolean;
          src?: string;
          decode?: () => Promise<void>;
          onload?: (() => void) | null;
          onerror?: (() => void) | null;
        }

        const win = globalThis as unknown as {
          document: {
            scrollingElement?: BrowserElement;
            documentElement?: BrowserElement;
            body?: BrowserElement;
            images?: ArrayLike<BrowserImage>;
          };
          scrollTo: (
            options: { top: number; left: number; behavior?: string } | number,
            y?: number,
          ) => void;
          scrollBy?: (x: number, y: number) => void;
          innerHeight?: number;
          scrollY?: number;
        };

        const doc = win.document;

        const timer = setInterval(() => {
          const scrollEl = doc.scrollingElement ?? doc.documentElement ?? doc.body;
          const currentScrollTop = (scrollEl && typeof scrollEl.scrollTop === "number")
            ? scrollEl.scrollTop
            : (win.scrollY || 0);
          const currentScrollHeight = (scrollEl && typeof scrollEl.scrollHeight === "number")
            ? scrollEl.scrollHeight
            : (doc.documentElement?.scrollHeight || 0);
          const currentClientHeight = (scrollEl && typeof scrollEl.clientHeight === "number")
            ? scrollEl.clientHeight
            : (win.innerHeight || 900);

          // Check for stuck / stalled scrolling
          if (Math.abs(currentScrollTop - lastScrollTop) <= 2) {
            consecutiveStuckCount++;
          } else {
            consecutiveStuckCount = 0;
          }
          lastScrollTop = currentScrollTop;

          // Dispatch scroll down on both window and scroll element
          if (typeof win.scrollBy === "function") {
            win.scrollBy(0, scrollStep);
          }
          if (scrollEl && typeof scrollEl.scrollBy === "function") {
            scrollEl.scrollBy(0, scrollStep);
          }

          // Termination criteria:
          // a) Subpixel buffer: within 25px of the bottom
          const reachedBottom = (currentScrollTop + currentClientHeight >= currentScrollHeight - 25);
          // b) Physical limit: scrollTop stopped advancing across 2 consecutive ticks
          const isStuck = consecutiveStuckCount >= 2;
          // c) Timeout limit
          const isTimeExceeded = Date.now() - startTime >= maxDurationMs;
          // d) Height cap
          const isHeightExceeded = currentScrollTop >= maxScrollHeight;

          if (reachedBottom || isStuck || isTimeExceeded || isHeightExceeded) {
            clearInterval(timer);

            // Dwell briefly at footer (350ms) to allow IntersectionObserver to fire & lazy footer assets to start
            setTimeout(async () => {
              // Trigger decode on visible footer images so they are painted
              try {
                if (doc.images && doc.images.length > 0) {
                  const imageArray: BrowserImage[] = Array.from(doc.images);
                  const pendingImages = imageArray
                    .filter((img) => !img.complete && img.src)
                    .slice(0, 15);

                  await Promise.allSettled(
                    pendingImages.map((img) =>
                      typeof img.decode === "function"
                        ? img.decode()
                        : new Promise<void>((r) => {
                            img.onload = () => r();
                            img.onerror = () => r();
                            setTimeout(r, 200);
                          }),
                    ),
                  );
                }
              } catch {
                // Ignore image decode exceptions
              }
              resolve();
            }, 350);
          }
        }, tickDelay);
      });
    });

    // 5. Scroll back to top instantly
    await page.evaluate(() => {
      const win = globalThis as unknown as {
        scrollTo: (
          options: { top: number; left: number; behavior?: string } | number,
          y?: number,
        ) => void;
      };
      if (typeof win.scrollTo === "function") {
        try {
          win.scrollTo({ top: 0, left: 0, behavior: "instant" });
        } catch {
          win.scrollTo(0, 0);
        }
      }
    });

    // 6. Double requestAnimationFrame flush so composited GPU layers finish painting
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const win = globalThis as unknown as {
            requestAnimationFrame: (cb: () => void) => void;
          };
          if (typeof win.requestAnimationFrame === "function") {
            win.requestAnimationFrame(() => {
              win.requestAnimationFrame(() => resolve());
            });
          } else {
            setTimeout(resolve, 50);
          }
        }),
    );

    // 7. Stable layout settlement delay (500ms is sufficient because scroll-behavior is instant)
    await new Promise((r) => setTimeout(r, 500));
  }

  // 8. Capture fully hydrated and rendered DOM content
  const rawHtml = await page.content();

  // 9. Capture screenshot in high-efficiency WebP format
  const screenshot = await page.screenshot({
    fullPage,
    type: "webp",
    quality: 80,
  });

  return {
    screenshotBuffer: screenshot.buffer as ArrayBuffer,
    rawHtml,
  };
}
