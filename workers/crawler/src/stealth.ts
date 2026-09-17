import type { Page } from "@cloudflare/puppeteer";

/**
 * Lightweight, zero-dependency stealth script for Cloudflare Puppeteer.
 * Surgically harvested from `puppeteer-extra-plugin-stealth`:
 * - Removes `navigator.webdriver`
 * - Mocks `window.chrome` & `window.chrome.runtime`
 * - Emulates standard `navigator.plugins` and `navigator.mimeTypes`
 * - Normalizes `navigator.languages` to ['en-US', 'en']
 * - Unmasks WebGL vendor / renderer from Google SwiftShader to Intel / Apple GPU
 * - Synchronizes window outer and inner dimensions
 *
 * Runs entirely inside the browser context via `page.evaluateOnNewDocument()`
 * without adding heavy external node dependencies to Cloudflare Workers.
 */
export async function injectStealthScripts(page: Page): Promise<void> {
  await page.evaluateOnNewDocument(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const win = globalThis as any;
    const nav = win.navigator;

    // 1. Pass the Webdriver Test
    try {
      if (nav && Object.getPrototypeOf(nav)) {
        delete (Object.getPrototypeOf(nav) as { webdriver?: unknown })
          .webdriver;
      }
      if (nav) {
        Object.defineProperty(nav, "webdriver", {
          get: () => undefined,
          configurable: true,
        });
      }
    } catch {}

    // 2. Mock window.chrome and window.chrome.runtime
    try {
      if (!win.chrome) {
        win.chrome = {};
      }

      if (!win.chrome.runtime) {
        win.chrome.runtime = {
          id: undefined,
          connect: () => {},
          sendMessage: () => {},
          onMessage: {
            addListener: () => {},
            removeListener: () => {},
          },
        };
      }

      if (!win.chrome.app) {
        win.chrome.app = {
          isInstalled: false,
          InstallState: {
            DISABLED: "disabled",
            INSTALLED: "installed",
            NOT_INSTALLED: "not_installed",
          },
          RunningState: {
            CANNOT_RUN: "cannot_run",
            READY_TO_RUN: "ready_to_run",
            RUNNING: "running",
          },
        };
      }
    } catch {}

    // 3. Emulate navigator.plugins and navigator.mimeTypes
    try {
      const fakePlugins = [
        {
          name: "Chrome PDF Plugin",
          filename: "internal-pdf-viewer",
          description: "Portable Document Format",
        },
        {
          name: "Chrome PDF Viewer",
          filename: "mhjfbmdgcfjbbpaeojofohoefgiehjai",
          description: "",
        },
        {
          name: "Native Client",
          filename: "internal-nacl-plugin",
          description: "",
        },
      ];

      if (nav) {
        Object.defineProperty(nav, "plugins", {
          get: () => fakePlugins,
          configurable: true,
        });

        Object.defineProperty(nav, "mimeTypes", {
          get: () => [
            {
              type: "application/pdf",
              suffixes: "pdf",
              description: "Portable Document Format",
              enabledPlugin: fakePlugins[0],
            },
          ],
          configurable: true,
        });
      }
    } catch {}

    // 4. Normalize navigator.languages
    try {
      if (nav) {
        Object.defineProperty(nav, "languages", {
          get: () => ["en-US", "en"],
          configurable: true,
        });
      }
    } catch {}

    // 5. Unmask WebGL vendor & renderer
    try {
      const getParameterProxy = function (
        original: (param: number) => unknown,
        context: unknown,
        param: number,
      ) {
        // UNMASKED_VENDOR_WEBGL (37445)
        if (param === 37445) {
          return "Intel Inc.";
        }
        // UNMASKED_RENDERER_WEBGL (37446)
        if (param === 37446) {
          return "Intel Iris OpenGL Engine";
        }
        return (original as (p: number) => unknown).call(context, param);
      };

      if (typeof win.WebGLRenderingContext !== "undefined") {
        const origGetParam1 = win.WebGLRenderingContext.prototype.getParameter;
        win.WebGLRenderingContext.prototype.getParameter = function (
          param: number,
        ) {
          return getParameterProxy(origGetParam1, this, param);
        };
      }

      if (typeof win.WebGL2RenderingContext !== "undefined") {
        const origGetParam2 = win.WebGL2RenderingContext.prototype.getParameter;
        win.WebGL2RenderingContext.prototype.getParameter = function (
          param: number,
        ) {
          return getParameterProxy(origGetParam2, this, param);
        };
      }
    } catch {}

    // 6. Ensure consistent window outer and inner dimensions
    try {
      if (win.outerWidth === 0) {
        Object.defineProperty(win, "outerWidth", {
          get: () => win.innerWidth,
          configurable: true,
        });
      }
      if (win.outerHeight === 0) {
        Object.defineProperty(win, "outerHeight", {
          get: () => win.innerHeight + 85,
          configurable: true,
        });
      }
    } catch {}
  });
}
