import base64
import hashlib
import io
import os
import re
import urllib.request
from typing import Any, Dict, List, Optional, Tuple

import modal

app = modal.App("motivecho-crawler")

# Define the remote container image with Playwright Chromium, Pillow, and BeautifulSoup
crawler_image = (
    modal.Image.debian_slim(python_version="3.11")
    .pip_install(
        "playwright==1.47.0",
        "playwright-stealth==1.0.6",
        "pillow>=10.0.0",
        "beautifulsoup4>=4.12.0",
        "fastapi>=0.100.0",
    )
    .run_commands("playwright install --with-deps chromium")
)

# Imports inside with crawler_image.imports() are only loaded inside the Modal container,
# preventing ModuleNotFoundError on the local deployment machine.
with crawler_image.imports():
    from bs4 import BeautifulSoup
    from fastapi import Header, HTTPException
    from PIL import Image, ImageChops, ImageDraw

# Third-party noise domains to block in browser requests
BLOCKED_URL_PATTERNS = [
    "intercom.io",
    "intercomcdn.com",
    "crisp.chat",
    "drift.com",
    "zendesk.com",
    "hotjar.com",
    "clarity.ms",
    "fullstory.com",
    "google-analytics.com",
    "googletagmanager.com",
    "posthog.com",
    "segment.io",
    "onetrust.com",
    "cookiebot.com",
]

ANTI_FLICKER_CSS = """
/* Text smoothing & consistency */
html {
    -webkit-font-smoothing: antialiased !important;
    text-rendering: optimizeLegibility !important;
}

/* Force instant transitions and pause/disable all animations */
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

/* Hide dynamic live clocks, countdown timers and rotating banners */
[data-timer],
.countdown,
[class*="countdown" i],
[id*="countdown" i],
[class*="ticker" i] {
    visibility: hidden !important;
}

/* Hide moving media, 3D WebGL canvases, and video loops that cause continuous frame-by-frame visual diffs */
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
}

/* Freeze marquees, tickers, and carousels */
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

/* Hide cookie consent dialogs, boilerplate overlays and scripts */
#onetrust-consent-sdk,
#CybotCookiebotDialog,
[id*="cookie-banner" i],
[class*="cookie-banner" i],
[id*="cookie-consent" i],
[class*="cookie-consent" i],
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
astro-island,
#intercom-container,
#drift-widget,
.crisp-client {
    display: none !important;
    visibility: hidden !important;
}

/* Neutralize modal scroll-locking and unconstrain SPA containers (#__next, #root, #app, main) */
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

body > div[class*="overflow-hidden"],
body > div[class*="overflow-x-hidden"],
body > div > div[class*="overflow-hidden"],
body > div > div[class*="overflow-x-hidden"],
[data-scroll-container] {
    overflow: visible !important;
    height: auto !important;
    max-height: none !important;
}
"""


def extract_clean_text(html: str) -> str:
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "noscript", "template", "dialog", "iframe", "svg", "header", "footer", "nav", "canvas", "video", "astro-island"]):
        tag.decompose()
    # Strip cookie banners and consent modals from DOM
    for el in soup.find_all(lambda tag: tag.has_attr("id") and any(c in tag["id"].lower() for c in ["cookie", "consent", "onetrust", "cookiebot"])):
        el.decompose()
    for el in soup.find_all(lambda tag: tag.has_attr("class") and any(any(c in cls.lower() for c in ["cookie", "consent", "onetrust"]) for cls in tag.get("class", []))):
        el.decompose()
    # Add newlines after block tags to match TypeScript normalizer formatting
    for block in soup.find_all(["p", "div", "section", "article", "h1", "h2", "h3", "h4", "h5", "h6", "li", "tr"]):
        block.append("\n")
    text = soup.get_text(separator="\n", strip=True)
    raw_lines = [line.strip() for line in text.split("\n") if len(line.strip()) > 0]

    lines = []
    for line in raw_lines:
        trimmed = line.strip()
        if not trimmed:
            continue
        # Skip leaked CSS rules / Tailwind / Radix
        if any(tok in trimmed for tok in ["--tw-", "--viewport-padding", "--fontFamily", "--ctaFont", "--iconHover", "--ds-", "! tailwindcss", "@layer base", "@layer utilities", "ProductIcon--"]):
            continue
        if re.match(r"^[.#:*\[\]\w,-]+\s*\{", trimmed, re.I) and (":" in trimmed and (";" in trimmed or "}" in trimmed)):
            continue
        if re.search(r"\b(?:background-color|box-sizing|border-radius|font-size|line-height|text-align|margin-top|padding-left|z-index|pointer-events|transform|animation|transition)\s*:", trimmed, re.I) and (";" in trimmed or "}" in trimmed):
            continue
        # Skip leaked SVG or HTML tags
        if re.match(r"^<[a-z0-9_-]+", trimmed, re.I) or trimmed.endswith(">") or "<path " in trimmed or "<svg " in trimmed or "<astro-island" in trimmed or "data-wf-" in trimmed:
            continue
        if re.search(r'\bd=["\'][Mm]', trimmed):
            continue
        # Skip CMS / Hydration state (Strapi, Sanity, Contentlayer, Next.js)
        if any(tok in trimmed for tok in ['\\"_key\\"', '\\"_type\\"', '\\"_id\\"', '\\"provider\\"', '\\"documentId\\"', '\\"snippet_code\\"', '\\"sidePanelContent\\"', '\\"changelogEntry\\"', '"_key":', '"_type":', '"_id":', '"provider":', '"canonicalSlug":', '"cl-entry:', '"cl-year:']):
            continue
        if re.search(r'(?:self\.__next_f|vinext\.navigationRuntime|bootstrap\.rsc|\.rsc\.push|Object\.defineProperty|Object\.getOwnPropertyDescriptor|MdxJsReact|useMDXComponents|_jsx_runtime|strapi-provider|strapiapp\.com|Loading draft mode toggle)', trimmed, re.I):
            continue
        # Skip cookie disclaimers and action buttons
        if re.search(r'\b(?:we use (?:third-party |strictly necessary )?cookies|cookie (?:policy|notice|preferences|settings|banner)|manage cookies|accept (?:all )?cookies|reject (?:all )?cookies|essential cookies|strictly necessary cookies|do not share my information|save my preferences|consent to (?:our use of )?cookies|legally-required cookie banner|single in-house cookie|no data is sent to a third party|cookies that are categorised as|stored on your browser as they are essential|to stop your information being shared|preferences, and show personalised ads|third-party cookies operate and handle your data|cookie-policy|opt-out of cookies)\b', trimmed, re.I):
            continue
        if re.match(r'^(?:do not share my information|do not sell my info(?:rmation)?|do not sell or share my personal information|save my preferences|save preferences|manage preferences|cookie settings|reject all|accept all)(?:\s*(?:reject all|accept all|save my preferences|save preferences))?$', trimmed, re.I):
            continue
        lines.append(trimmed)
    return "\n".join(lines)


def compute_visual_diff(
    prev_image_bytes: bytes,
    curr_image_bytes: bytes,
    diff_threshold_percent: float = 0.8,
) -> Tuple[float, bool, Optional[bytes], List[Dict[str, int]]]:
    """Compares two images using Pillow, returns percentage change, visual diff mask image, and bounding boxes."""
    try:
        prev_img = Image.open(io.BytesIO(prev_image_bytes)).convert("RGB")
        curr_img = Image.open(io.BytesIO(curr_image_bytes)).convert("RGB")

        # Standardize comparison width (1280px) while maintaining aspect ratio
        target_w = 1280
        scale1 = target_w / float(prev_img.width)
        h1 = int(float(prev_img.height) * scale1)
        scale2 = target_w / float(curr_img.width)
        h2 = int(float(curr_img.height) * scale2)

        prev_resized = prev_img.resize((target_w, h1), Image.Resampling.BILINEAR)
        curr_resized = curr_img.resize((target_w, h2), Image.Resampling.BILINEAR)

        # Pad height to match if one page is longer
        max_h = max(h1, h2)
        canvas1 = Image.new("RGB", (target_w, max_h), (255, 255, 255))
        canvas2 = Image.new("RGB", (target_w, max_h), (255, 255, 255))
        canvas1.paste(prev_resized, (0, 0))
        canvas2.paste(curr_resized, (0, 0))

        # Compute difference
        diff = ImageChops.difference(canvas1, canvas2).convert("L")

        # Threshold diff: pixel delta > 25 is a change (filters out font rendering subpixel noise)
        threshold = 25
        diff_binary = diff.point(lambda p: 255 if p > threshold else 0)

        # Count changed pixels
        hist = diff_binary.histogram()
        changed_pixels = hist[255] if len(hist) > 255 else 0
        total_pixels = target_w * max_h
        diff_percentage = round((changed_pixels / total_pixels) * 100, 2)
        is_changed = diff_percentage >= diff_threshold_percent

        # Generate Bounding Boxes by grid clustering (40x40 pixel blocks)
        block_size = 40
        grid_w = target_w // block_size
        grid_h = max_h // block_size
        grid = [[False for _ in range(grid_w)] for _ in range(grid_h)]

        diff_pixels = diff_binary.load()
        for by in range(grid_h):
            for bx in range(grid_w):
                changed_in_block = 0
                for y in range(by * block_size, min((by + 1) * block_size, max_h), 4):
                    for x in range(bx * block_size, min((bx + 1) * block_size, target_w), 4):
                        if diff_pixels[x, y] == 255:
                            changed_in_block += 1
                if changed_in_block >= 3:
                    grid[by][bx] = True

        bounding_boxes: List[Dict[str, int]] = []
        visited = [[False for _ in range(grid_w)] for _ in range(grid_h)]

        for by in range(grid_h):
            for bx in range(grid_w):
                if grid[by][bx] and not visited[by][bx]:
                    min_x, max_x = bx, bx
                    min_y, max_y = by, by
                    stack = [(bx, by)]
                    visited[by][bx] = True
                    count = 0

                    while stack and count < 200:
                        cx, cy = stack.pop()
                        count += 1
                        min_x = min(min_x, cx)
                        max_x = max(max_x, cx)
                        min_y = min(min_y, cy)
                        max_y = max(max_y, cy)

                        for nx, ny in [(cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)]:
                            if 0 <= nx < grid_w and 0 <= ny < grid_h:
                                if grid[ny][nx] and not visited[ny][nx]:
                                    visited[ny][nx] = True
                                    stack.append((nx, ny))

                    pad = 10
                    px_x = max(0, min_x * block_size - pad)
                    px_y = max(0, min_y * block_size - pad)
                    px_w = min(target_w - px_x, (max_x - min_x + 1) * block_size + 2 * pad)
                    px_h = min(max_h - px_y, (max_y - min_y + 1) * block_size + 2 * pad)

                    bounding_boxes.append({
                        "x": px_x,
                        "y": px_y,
                        "width": px_w,
                        "height": px_h,
                    })

        # Draw red bounding box overlays on current image copy
        diff_mask = canvas2.copy()
        draw = ImageDraw.Draw(diff_mask)
        for box in bounding_boxes[:30]:
            draw.rectangle(
                [box["x"], box["y"], box["x"] + box["width"], box["y"] + box["height"]],
                outline="#FF0055",
                width=3,
            )

        mask_buffer = io.BytesIO()
        diff_mask.save(mask_buffer, format="JPEG", quality=85)
        return diff_percentage, is_changed, mask_buffer.getvalue(), bounding_boxes

    except Exception as e:
        print(f"[Modal Diff Error] Failed to compute visual diff: {e}")
        return 0.0, False, None, []


@app.function(
    image=crawler_image,
    timeout=90,
    max_containers=50,
    secrets=[modal.Secret.from_name("motivecho-secrets")],
)
@modal.fastapi_endpoint(method="POST")
async def crawl(payload: Dict[str, Any]) -> Dict[str, Any]:
    url = (payload.get("url") or "").strip()
    if not url:
        return {"error": "Missing 'url' parameter in request body", "httpStatus": 400}

    # 1. Authenticate Request via Bearer Token if configured
    expected_token = os.environ.get("MODAL_API_KEY")
    auth_header = payload.get("authorization")
    if expected_token and auth_header:
        token = auth_header.replace("Bearer ", "").strip()
        if token != expected_token:
            return {"error": "Unauthorized", "httpStatus": 401}

    from playwright.async_api import async_playwright
    from playwright_stealth import stealth_async

    status_code = 200

    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(
                headless=True,
                args=[
                    "--no-sandbox",
                    "--disable-setuid-sandbox",
                    "--disable-dev-shm-usage",
                    "--disable-accelerated-2d-canvas",
                    "--no-first-run",
                    "--no-zygote",
                    "--single-process",
                    "--disable-gpu",
                ],
            )

            context = await browser.new_context(
                viewport={"width": 1440, "height": 900},
                user_agent=(
                    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                    "AppleWebKit/537.36 (KHTML, like Gecko) "
                    "Chrome/128.0.0.0 Safari/537.36"
                ),
                color_scheme="light",
                device_scale_factor=1,
                locale="en-US",
                timezone_id="UTC",
                extra_http_headers={
                    "Accept-Language": "en-US,en;q=0.9",
                },
            )

            # Pin US geo cookies to prevent edge PoP multi-region translation flapping (e.g. Stripe, Linear)
            try:
                await context.add_cookies([
                    {"name": "stripe_country", "value": "US", "url": url},
                    {"name": "country", "value": "US", "url": url},
                    {"name": "preferred_locale", "value": "en-US", "url": url},
                    {"name": "locale", "value": "en-US", "url": url},
                    {"name": "lang", "value": "en", "url": url},
                    {"name": "OptanonAlertBoxClosed", "value": "true", "url": url},
                ])
            except Exception as ce:
                print(f"[Modal] Cookie notice: {ce}")

            page = await context.new_page()

            # Emulate reduced motion to skip transitions and animated SVG/canvas effects
            try:
                await page.emulate_media(reduced_motion="reduce", color_scheme="light")
            except Exception:
                pass

            # Apply stealth anti-bot evasion
            await stealth_async(page)

            # Block third-party tracking, chat widgets, cookie popups to prevent noise
            # But NEVER abort root navigation or assets from the target domain being crawled!
            import urllib.parse
            target_parsed = urllib.parse.urlparse(url)
            target_hostname = (target_parsed.hostname or "").lower().replace("www.", "")

            async def intercept_route(route):
                req_url = route.request.url.lower()
                if target_hostname and target_hostname in req_url:
                    await route.continue_()
                    return

                if any(noise in req_url for noise in BLOCKED_URL_PATTERNS):
                    await route.abort()
                else:
                    await route.continue_()

            await page.route("**/*", intercept_route)

            # Navigate to target page
            response = await page.goto(
                url,
                wait_until="domcontentloaded",
                timeout=45000,
            )
            if response:
                status_code = response.status

            # Dwell time for dynamic client-side hydration
            dwell_ms = payload.get("waitForTimeoutMs", 2000)
            await page.wait_for_timeout(dwell_ms)

            # Inject comprehensive anti-flicker and animation-disabling CSS
            await page.add_style_tag(content=ANTI_FLICKER_CSS)

            # Pause all HTML5 video elements and finish running Web Animations
            try:
                await page.evaluate("""
                    () => {
                        document.querySelectorAll('video').forEach(v => {
                            try { v.pause(); v.currentTime = 0; } catch(e) {}
                        });
                        if (document.getAnimations) {
                            document.getAnimations().forEach(a => {
                                try { a.finish(); } catch(e) {}
                            });
                        }
                    }
                """)
            except Exception:
                pass

            # Progressive scroll to trigger lazy loading observers
            await page.evaluate("""
                async () => {
                    await new Promise((resolve) => {
                        const scrollStep = 800;
                        const maxScroll = 16000;
                        const startTime = Date.now();
                        let lastY = -1;
                        let stuck = 0;

                        const timer = setInterval(() => {
                            const scrollEl = document.scrollingElement || document.documentElement || document.body;
                            const scrollHeight = scrollEl ? scrollEl.scrollHeight : 1000;
                            const currentY = window.scrollY || (scrollEl ? scrollEl.scrollTop : 0);

                            if (currentY === lastY) {
                                stuck++;
                            } else {
                                stuck = 0;
                                lastY = currentY;
                            }

                            if (
                                (currentY + window.innerHeight >= scrollHeight - 30 && stuck >= 2) ||
                                currentY >= maxScroll ||
                                stuck >= 5 ||
                                Date.now() - startTime >= 3500
                            ) {
                                clearInterval(timer);
                                setTimeout(() => {
                                    window.scrollTo(0, 0);
                                    if (scrollEl) scrollEl.scrollTop = 0;
                                    resolve();
                                }, 200);
                            } else {
                                window.scrollBy(0, scrollStep);
                            }
                        }, 80);
                    });
                }
            """)
            await page.wait_for_timeout(300)

            # Measure true layout height and unconstrain viewport if needed
            full_page = payload.get("fullPage", True)
            if full_page:
                try:
                    true_height = await page.evaluate("""
                        () => {
                            const doc = document;
                            const body = doc.body;
                            const html = doc.documentElement;
                            const scrollEl = doc.scrollingElement;
                            let maxH = Math.max(
                                scrollEl ? scrollEl.scrollHeight : 0,
                                body ? body.scrollHeight : 0,
                                html ? html.scrollHeight : 0,
                                body ? body.offsetHeight : 0,
                                html ? html.offsetHeight : 0,
                            );
                            const containers = doc.querySelectorAll('#__next, #root, #app, main, body > div');
                            containers.forEach(el => {
                                if (el) maxH = Math.max(maxH, el.scrollHeight || 0, el.offsetHeight || 0);
                            });
                            return Math.min(Math.max(900, maxH), 16000);
                        }
                    """)
                    await page.set_viewport_size({"width": 1440, "height": int(true_height)})
                    await page.wait_for_timeout(150)
                except Exception:
                    pass

            # Capture screenshot
            screenshot_bytes = await page.screenshot(
                full_page=full_page,
                type="jpeg",
                quality=80,
            )

            # Reset viewport
            try:
                await page.set_viewport_size({"width": 1440, "height": 900})
            except Exception:
                pass

            # Extract rendered HTML and clean text
            raw_html = await page.content()
            clean_text = extract_clean_text(raw_html)
            sha256_hash = hashlib.sha256(clean_text.encode("utf-8")).hexdigest()

            await browser.close()

            # Process Visual Diff if previous screenshot provided
            visual_diff_result = None
            diff_mask_b64 = None
            prev_url = payload.get("previousScreenshotUrl")

            if prev_url:
                try:
                    req = urllib.request.Request(
                        prev_url,
                        headers={"User-Agent": "Motivecho-DiffEngine/1.0"},
                    )
                    with urllib.request.urlopen(req, timeout=10) as resp:
                        prev_bytes = resp.read()

                    pct, changed, mask_bytes, boxes = compute_visual_diff(
                        prev_bytes, screenshot_bytes
                    )
                    visual_diff_result = {
                        "visualDiffPercentage": pct,
                        "isVisuallyChanged": changed,
                        "boundingBoxes": boxes,
                    }
                    if mask_bytes:
                        diff_mask_b64 = base64.b64encode(mask_bytes).decode("utf-8")
                except Exception as diff_err:
                    print(f"[Modal] Notice: previous screenshot fetch failed: {diff_err}")

            screenshot_b64 = base64.b64encode(screenshot_bytes).decode("utf-8")

            return {
                "rawHtml": raw_html,
                "cleanText": clean_text,
                "sha256Hash": sha256_hash,
                "screenshotBase64": screenshot_b64,
                "diffMaskBase64": diff_mask_b64,
                "httpStatus": status_code,
                "usedBrowser": True,
                "visualDiff": visual_diff_result,
            }

    except Exception as e:
        print(f"[Modal Crawler Exception] Failed for {url}: {e}")
        return {
            "rawHtml": "",
            "cleanText": "",
            "sha256Hash": "",
            "httpStatus": 500,
            "usedBrowser": False,
            "error": str(e),
        }
