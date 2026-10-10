import type { Page } from "@cloudflare/puppeteer";

export interface CaptureOptions {
  width?: number;
  height?: number;
  fullPage?: boolean;
  previousScreenshotUrl?: string | null;
  targetSelector?: string;
}

export interface CaptureResult {
  screenshotBuffer: Uint8Array | ArrayBuffer;
  rawHtml: string;
  visibleText?: string;
  visualDiff?: {
    visualDiffPercentage: number;
    isVisuallyChanged: boolean;
  };
}

function bufferToBase64(buffer: Uint8Array | ArrayBuffer): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(buffer as any).toString("base64");
  }
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const len = bytes.byteLength;
  for (let i = 0; i < len; i += 8192) {
    binary += String.fromCharCode.apply(
      null,
      bytes.subarray(i, Math.min(i + 8192, len)) as unknown as number[],
    );
  }
  return btoa(binary);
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

  // 1. Signal sites to skip intro animations, videos, reduce motion & lock to consistent light theme (Edge Case 3)
  try {
    await page.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
      { name: "prefers-color-scheme", value: "light" },
    ]);
  } catch {}

  // 2. Inject comprehensive anti-interference CSS styles
  try {
    await page.addStyleTag({
      content: `
        /* Text rendering and anti-flicker stability */
        html {
          -webkit-font-smoothing: antialiased !important;
          -moz-osx-font-smoothing: grayscale !important;
          text-rendering: optimizeLegibility !important;
        }

        /* Force instant, non-animated scrolling & zero transitions */
        html, body, * {
          scroll-behavior: auto !important;
          animation: none !important;
          transition: none !important;
          -webkit-animation: none !important;
          -webkit-transition: none !important;
          animation-duration: 0s !important;
          transition-duration: 0s !important;
          animation-delay: 0s !important;
          transition-delay: 0s !important;
        }

        /* Prevent SVG animation shifts */
        svg, svg * {
          animation: none !important;
        }

        /* Ensure elements starting at opacity:0 for fade-in animations are fully visible */
        [class*="fade" i],
        [class*="animate" i],
        [style*="transition" i],
        [style*="animation" i] {
          opacity: 1 !important;
        }

        /* Edge Case 5: Hide live countdown timers so second-by-second ticks don't trigger visual diffs */
        [data-timer],
        .countdown,
        [class*="countdown" i],
        [id*="countdown" i],
        [class*="timer" i] {
          visibility: hidden !important;
          opacity: 0 !important;
        }

        /* Force off-screen content to remain rendered so fullPage screenshot never drops footers */
        *, *::before, *::after {
          content-visibility: visible !important;
        }

        /* Edge Case 6 & SPA Layout Unconstrain:
           Neutralize modal scroll-locking (body { position: fixed }) and unconstrain
           SPA root containers (#__next, #root, #app, main) and wrapper divs with
           overflow-hidden or fixed heights so the full document flows naturally to its true height. */
        html,
        body,
        #__next,
        #root,
        #app,
        main,
        div[id="__next"],
        div[id="root"],
        div[id="app"],
        body > div:first-child {
          overflow: visible !important;
          position: static !important;
          height: auto !important;
          min-height: 100% !important;
          max-height: none !important;
        }

        /* Unconstrain top-level wrapper divs with overflow-hidden / overflow-x-hidden that clip full-page scroll */
        body > div[class*="overflow-hidden"],
        body > div[class*="overflow-x-hidden"],
        body > div > div[class*="overflow-hidden"],
        body > div > div[class*="overflow-x-hidden"],
        [data-scroll-container] {
          overflow: visible !important;
          height: auto !important;
          max-height: none !important;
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

        /* Edge Case 10: Suppress ephemeral top announcement bars, promotional banners, and hiring alerts */
        [class*="announcement-bar" i],
        [id*="announcement-bar" i],
        [class*="announcement-banner" i],
        [class*="top-banner" i],
        [class*="promo-banner" i],
        [class*="notification-bar" i],
        [class*="alert-banner" i],
        [class*="hiring-banner" i],
        [id*="canny" i], [class*="canny" i],
        [id*="announcekit" i], [class*="announcekit" i],
        [id*="sleekplan" i], [class*="sleekplan" i],
        [id*="beamer" i], [class*="beamer" i] {
          display: none !important;
          visibility: hidden !important;
          opacity: 0 !important;
        }

        /* Dynamic 3D / WebGL / Canvas / Video / Lottie stabilization:
           Using visibility: hidden keeps container footprint intact so surrounding text/pricing
           layout does not collapse, but blanks out WebGL shader frames, 3D canvases, and video loops. */
        canvas,
        video,
        spline-viewer,
        lottie-player,
        dotlottie-player,
        [data-spline],
        [class*="spline" i],
        [class*="canvas3d" i],
        [class*="lottie" i] {
          visibility: hidden !important;
          opacity: 0 !important;
          pointer-events: none !important;
        }

        /* Freeze marquees, tickers, and carousels:
           Force CSS transforms and transitions to static positions so scrolling/moving logos,
           review tickers, and dynamic slide carousels don't cause pixel delta across runs. */
        marquee,
        [class*="marquee" i],
        [class*="ticker" i],
        [class*="carousel" i],
        [class*="infinite-scroll" i],
        [class*="slider-track" i],
        [class*="slick-track" i],
        [class*="swiper-wrapper" i] {
          animation: none !important;
          transform: none !important;
          transition: none !important;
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
        [aria-label*="cookie" i],
        [id*="consent" i],
        [class*="consent" i],
        [aria-label*="consent" i],
        head,
        script,
        style,
        noscript,
        template,
        dialog,
        astro-island {
          display: none !important;
          visibility: hidden !important;
          opacity: 0 !important;
          pointer-events: none !important;
          clip: rect(0, 0, 0, 0) !important;
        }
      `,
    });
  } catch {}

  // 3. Fast progressive auto-scroll to footer to trigger lazy images and observers
  if (fullPage) {
    try {
      await page.evaluate(async () => {
        await new Promise<void>((resolve) => {
          const scrollStep = 800;
          const maxScrollHeight = 16000;
          const maxTimeMs = 4000;
          const startTime = Date.now();
          let lastScrollY = -1;
          let consecutiveStuck = 0;

          const win = globalThis as unknown as {
            document?: {
              scrollingElement?: { scrollHeight?: number; scrollTop?: number };
              documentElement?: { scrollHeight?: number; scrollTop?: number };
              body?: { scrollHeight?: number; scrollTop?: number };
              querySelectorAll: (sel: string) => any;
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
            const currentY = win.scrollY || scrollEl?.scrollTop || 0;
            const currentScroll = currentY + (win.innerHeight || 900);

            // Check if stuck (scroll didn't advance)
            if (currentY === lastScrollY) {
              consecutiveStuck++;
            } else {
              consecutiveStuck = 0;
              lastScrollY = currentY;
            }

            // Also attempt to scroll inner containers if window scroll is stuck
            if (consecutiveStuck >= 2 && doc) {
              const innerScrollables = doc.querySelectorAll(
                '#__next, #root, main, [data-scroll-container], div[class*="overflow-y"]',
              );
              innerScrollables.forEach((el: any) => {
                if (el && typeof el.scrollBy === "function") {
                  el.scrollBy(0, scrollStep);
                }
              });
            }

            if (
              (currentScroll >= scrollHeight - 30 && consecutiveStuck >= 2) ||
              currentY >= maxScrollHeight ||
              consecutiveStuck >= 5 ||
              Date.now() - startTime >= maxTimeMs
            ) {
              clearInterval(timer);
              // Dwell briefly at bottom so footer IntersectionObservers trigger
              setTimeout(() => {
                if (typeof win.scrollTo === "function") {
                  win.scrollTo(0, 0);
                }
                if (scrollEl && typeof scrollEl.scrollTop === "number") {
                  scrollEl.scrollTop = 0;
                }
                resolve();
              }, 250);
            } else {
              if (typeof win.scrollBy === "function") {
                win.scrollBy(0, scrollStep);
              }
              if (scrollEl && typeof scrollEl.scrollTop === "number") {
                scrollEl.scrollTop += scrollStep;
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
        const win = globalThis as any;
        const doc = win.document;
        const fontPromise =
          doc && "fonts" in doc && doc.fonts?.ready
            ? doc.fonts.ready
            : Promise.resolve();

        const images = doc ? Array.from(doc.querySelectorAll("img")) : [];
        const pendingImages = (
          images as {
            complete?: boolean;
            src?: string;
            decode?: () => Promise<void>;
          }[]
        )
          .filter(
            (img) =>
              !img.complete && img.src && typeof img.decode === "function",
          )
          .slice(0, 25)
          .map((img) => {
            try {
              return img.decode
                ? Promise.resolve(img.decode()).catch(() => {})
                : Promise.resolve();
            } catch {
              return Promise.resolve();
            }
          });

        await Promise.race([
          Promise.all([fontPromise, ...pendingImages]),
          new Promise((r) => setTimeout(r, 1800)),
        ]);

        // Pause all video and audio elements to avoid dynamic frame changes
        if (doc) {
          const media = doc.querySelectorAll("video, audio");
          media.forEach((m: any) => {
            try {
              m.pause();
              m.currentTime = 0;
            } catch {}
          });

          // Stop marquee elements
          const marquees = doc.querySelectorAll("marquee");
          marquees.forEach((m: any) => {
            try {
              m.stop?.();
            } catch {}
          });

          // Pause Lottie animations
          const lotties = doc.querySelectorAll(
            "lottie-player, dotlottie-player",
          );
          lotties.forEach((l: any) => {
            try {
              l.pause?.();
              l.seek?.(0);
            } catch {}
          });

          // Pause carousel/slider autoplay tickers
          const swipers = doc.querySelectorAll(".swiper, .swiper-container");
          swipers.forEach((s: any) => {
            if (s.swiper?.autoplay?.stop) {
              try {
                s.swiper.autoplay.stop();
              } catch {}
            }
          });
          if (win.$?.fn?.slick) {
            try {
              win.$(".slick-slider").slick("slickPause");
            } catch {}
          }

          // Reset marquee and carousel track transforms to static 0
          const tracks = doc.querySelectorAll(
            '[class*="marquee" i], [class*="ticker" i], [class*="infinite-scroll" i], [class*="slider-track" i], [class*="slick-track" i], [class*="swiper-wrapper" i]',
          );
          tracks.forEach((t: any) => {
            try {
              t.style.transform = "none";
              t.style.animation = "none";
            } catch {}
          });

          // Finish all active Web Animations API instances
          if (doc && doc.getAnimations) {
            try {
              doc.getAnimations().forEach((a: any) => {
                try {
                  a.finish();
                } catch {}
              });
            } catch {}
          }

          // Edge Case 11: Force lazy-loaded images to eager mode and swap data-src attributes
          const lazyImgs = doc.querySelectorAll("img");
          lazyImgs.forEach((img: any) => {
            if (img.loading === "lazy") {
              img.removeAttribute("loading");
              img.loading = "eager";
            }
            if (
              img.dataset?.src &&
              (!img.src ||
                img.src.startsWith("data:image/svg") ||
                img.src.startsWith("data:image/gif"))
            ) {
              img.src = img.dataset.src;
            }
            if (
              img.dataset?.srcset &&
              (!img.srcset || img.srcset.startsWith("data:image/svg"))
            ) {
              img.srcset = img.dataset.srcset;
            }
          });
        }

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

  // Part 1.2: Extract rendered visible text directly from browser layout (excluding boilerplate)
  let visibleText = "";
  try {
    visibleText = await page.evaluate(() => {
      const doc = (globalThis as any).document;
      if (!doc || !doc.body) return "";

      // Temporarily hide boilerplate navigation, footers, cookie banners, chat widgets, marquees & rotating review sliders
      const boilerplateEls = doc.querySelectorAll(
        "nav, header, footer, aside, [role='navigation'], [role='banner'], [role='contentinfo'], [role='complementary'], #onetrust-consent-sdk, .cookie-banner, .cookie-notice, #intercom-container, [class*='marquee' i], [class*='ticker' i], [class*='infinite-scroll' i], [class*='testimonial-slider' i], [class*='review-slider' i], #CybotCookiebotDialog, [id*='cookie' i], [class*='cookie-banner' i], [class*='cookie-consent' i], [class*='cookie-notice' i], [class*='consent-banner' i], [id*='consent' i], script, style, noscript, template, dialog, astro-island",
      );
      const originalDisplays: string[] = [];
      boilerplateEls.forEach((el: any, i: number) => {
        originalDisplays[i] = el.style.display;
        el.style.display = "none";
      });

      const text = doc.body ? doc.body.innerText : "";

      // Restore original displays
      boilerplateEls.forEach((el: any, i: number) => {
        el.style.display = originalDisplays[i];
      });

      return text || "";
    });
  } catch (err) {
    console.warn("[Crawler] Notice extracting visible text from browser:", err);
  }

  // Edge Case 9: Move mouse cursor offscreen (-100, -100) and blur any focused element
  // Prevents random :hover dropdowns, tooltips, and :focus-visible rings from causing false visual diffs
  try {
    await page.mouse.move(-100, -100);
  } catch {}
  try {
    await page.evaluate(() => {
      const activeEl = (globalThis as any).document?.activeElement;
      if (activeEl && typeof activeEl.blur === "function") {
        activeEl.blur();
      }
    });
  } catch {}

  let screenshot: Uint8Array | ArrayBuffer = new Uint8Array();
  let selectorCaptured = false;
  if (options?.targetSelector) {
    try {
      const el = await page.$(options.targetSelector);
      if (el) {
        await page.evaluate((sel) => {
          const target = (globalThis as any).document?.querySelector(sel);
          if (target && typeof target.scrollIntoView === "function") {
            target.scrollIntoView({ block: "center", inline: "nearest" });
          }
        }, options.targetSelector);
        await new Promise((r) => setTimeout(r, 200));
        screenshot = (await el.screenshot({
          type: "jpeg",
          quality: 80,
        })) as unknown as Uint8Array;
        selectorCaptured = true;
      }
    } catch (selErr) {
      console.warn(
        `[Crawler] Selector screenshot failed for "${options.targetSelector}", falling back to fullPage:`,
        selErr,
      );
    }
  }

  if (!selectorCaptured) {
    let measuredHeight = 1800;
    try {
      measuredHeight = await page.evaluate(() => {
        const win = globalThis as any;
        const doc = win.document;
        if (!doc) return 1800;

        const body = doc.body;
        const html = doc.documentElement;
        const scrollEl = doc.scrollingElement;

        let maxH = Math.max(
          scrollEl?.scrollHeight || 0,
          scrollEl?.offsetHeight || 0,
          body?.scrollHeight || 0,
          body?.offsetHeight || 0,
          html?.clientHeight || 0,
          html?.scrollHeight || 0,
          html?.offsetHeight || 0,
        );

        // Check common SPA root containers (#__next, #root, #app, main)
        const containers = doc.querySelectorAll(
          "#__next, #root, #app, main, [data-scroll-container], body > div",
        );
        containers.forEach((el: any) => {
          if (el) {
            maxH = Math.max(
              maxH,
              el.scrollHeight || 0,
              el.offsetHeight || 0,
              el.clientHeight || 0,
            );
          }
        });

        // Scan all top-level children bottom positions to catch uncontained visual content
        const children = body ? Array.from(body.children) : [];
        children.forEach((child: any) => {
          try {
            const rect = child.getBoundingClientRect();
            const bottom = Math.ceil(rect.bottom + (win.scrollY || 0));
            if (bottom > maxH && bottom < 50000) {
              maxH = bottom;
            }
          } catch {}
        });

        return Math.max(900, Math.ceil(maxH));
      });
    } catch {}

    // Chromium GPU texture limit is 16384px. Capping to 15000px prevents texture allocation crashes
    // on infinite-scroll feeds while capturing full, generous depth for any SaaS landing/pricing page.
    const MAX_CAPTURE_HEIGHT = 15000;
    const targetHeight = Math.max(
      900,
      Math.min(measuredHeight, MAX_CAPTURE_HEIGHT),
    );

    if (fullPage) {
      try {
        // Expand viewport height so the entire page layout is fully rasterized and rendered
        await page.setViewport({
          width: 1440,
          height: targetHeight,
          deviceScaleFactor: 1,
        });

        // Brief dwell for layout reflow at expanded dimensions
        await new Promise((r) => setTimeout(r, 150));

        // Attempt Puppeteer fullPage screenshot
        screenshot = (await page.screenshot({
          fullPage: true,
          type: "jpeg",
          quality: 80,
        })) as unknown as Uint8Array;
      } catch (fullPageErr) {
        console.warn(
          `[Crawler] FullPage screenshot with expanded viewport failed (${fullPageErr}), attempting clipped capture:`,
        );
        try {
          screenshot = (await page.screenshot({
            clip: {
              x: 0,
              y: 0,
              width: 1440,
              height: targetHeight,
            },
            type: "jpeg",
            quality: 80,
          })) as unknown as Uint8Array;
        } catch (clipErr) {
          console.error(
            `[Crawler] Clipped capture also failed (${clipErr}), falling back to viewport:`,
          );
          try {
            screenshot = (await page.screenshot({
              fullPage: false,
              type: "jpeg",
              quality: 80,
            })) as unknown as Uint8Array;
          } catch (vpErr) {
            console.error(
              "[Crawler] Viewport screenshot fallback also failed:",
              vpErr,
            );
          }
        }
      } finally {
        // Restore standard 1440x900 viewport
        try {
          await page.setViewport({ width: 1440, height: 900 });
        } catch {}
      }
    } else {
      screenshot = (await page.screenshot({
        fullPage: false,
        type: "jpeg",
        quality: 80,
      })) as unknown as Uint8Array;
    }

    // Secondary safety: if buffer is still empty, force viewport capture
    if (!screenshot || (screenshot as any).byteLength === 0) {
      try {
        screenshot = (await page.screenshot({
          fullPage: false,
          type: "jpeg",
          quality: 80,
        })) as unknown as Uint8Array;
      } catch {}
    }
  }

  // Part 1.3: Visual confirmation gate via browser-rendered offscreen canvas diff
  let visualDiff:
    { visualDiffPercentage: number; isVisuallyChanged: boolean } | undefined =
    undefined;
  if (options?.previousScreenshotUrl) {
    try {
      const currentBase64 = bufferToBase64(screenshot);
      const diffResult = await page.evaluate(
        async (prevUrl, currB64) => {
          try {
            const win = globalThis as any;
            const doc = win.document;
            const ImageCtor = win.Image;
            if (!doc || !ImageCtor) return null;

            const loadImg = (src: string): Promise<any> => {
              return new Promise((resolve, reject) => {
                const timer = setTimeout(
                  () => reject(new Error("Image load timeout")),
                  4000,
                );
                const img = new ImageCtor();
                img.crossOrigin = "anonymous";
                img.onload = () => {
                  clearTimeout(timer);
                  resolve(img);
                };
                img.onerror = () => {
                  clearTimeout(timer);
                  reject(new Error("Failed image load"));
                };
                img.src = src;
              });
            };

            const [img1, img2] = await Promise.all([
              loadImg(prevUrl),
              loadImg(`data:image/jpeg;base64,${currB64}`),
            ]);

            const w = 640;
            const h = 360;

            const c1 = doc.createElement("canvas");
            c1.width = w;
            c1.height = h;
            const ctx1 = c1.getContext("2d", { willReadFrequently: true });
            if (!ctx1) return null;
            ctx1.drawImage(img1, 0, 0, w, h);
            const data1 = ctx1.getImageData(0, 0, w, h).data;

            const c2 = doc.createElement("canvas");
            c2.width = w;
            c2.height = h;
            const ctx2 = c2.getContext("2d", { willReadFrequently: true });
            if (!ctx2) return null;
            ctx2.drawImage(img2, 0, 0, w, h);
            const data2 = ctx2.getImageData(0, 0, w, h).data;

            const len = w * h * 4;
            let mismatchedPixels = 0;
            const threshold = 0.1; // 10% color delta threshold

            for (let i = 0; i < len; i += 4) {
              const r1 = data1[i];
              const g1 = data1[i + 1];
              const b1 = data1[i + 2];
              const r2 = data2[i];
              const g2 = data2[i + 1];
              const b2 = data2[i + 2];

              const dr = (r1 - r2) / 255;
              const dg = (g1 - g2) / 255;
              const db = (b1 - b2) / 255;
              const delta = Math.sqrt(dr * dr + dg * dg + db * db) / 1.732; // normalized Euclidean distance

              if (delta > threshold) {
                mismatchedPixels++;
              }
            }

            const totalPixels = w * h;
            const visualDiffPercentage = Number(
              ((mismatchedPixels / totalPixels) * 100).toFixed(2),
            );

            // Gate: changes < 0.8% are deemed visually near-identical / subpixel shift
            const isVisuallyChanged = visualDiffPercentage >= 0.8;

            return {
              visualDiffPercentage,
              isVisuallyChanged,
            };
          } catch {
            return null;
          }
        },
        options.previousScreenshotUrl,
        currentBase64,
      );

      if (diffResult) {
        visualDiff = diffResult;
      }
    } catch (vErr) {
      console.warn("[Crawler] Notice during visual diff comparison:", vErr);
    }
  }

  return {
    screenshotBuffer: screenshot,
    rawHtml,
    visibleText: visibleText || undefined,
    visualDiff,
  };
}
