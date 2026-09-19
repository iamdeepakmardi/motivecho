/**
 * Client-Side Visual Pixel Diffing & Heatmap Generator.
 * Surgically adapted from `pixelmatch` (Mapbox) for high-performance in-browser rendering.
 *
 * Compares two screenshot URLs using an offscreen HTML5 Canvas, detects modified
 * pixels, generates an alpha-blended diff heatmap, and computes the exact visual change %.
 */

export interface VisualDiffOptions {
  /** Matching threshold between 0 and 1; smaller is more sensitive (default: 0.08) */
  threshold?: number;
  /** Opacity of original image in diff background (0 to 1, default: 0.12) */
  alpha?: number;
  /** Color of mismatched pixels in [R, G, B] format (default: red [239, 68, 68]) */
  diffColor?: [number, number, number];
}

export interface VisualDiffResult {
  diffDataUrl: string;
  mismatchedPixels: number;
  totalPixels: number;
  diffPercentage: number;
  width: number;
  height: number;
}

/**
 * Color delta based on simplified perceived luminance & Euclidean distance.
 */
export function colorDelta(
  r1: number,
  g1: number,
  b1: number,
  a1: number,
  r2: number,
  g2: number,
  b2: number,
  a2: number,
  maxDelta: number,
): number {
  if (r1 === r2 && g1 === g2 && b1 === b2 && a1 === a2) {
    return 0;
  }

  if (a1 < 255 || a2 < 255) {
    // Semi-transparent alpha blend against white background
    const alpha1 = a1 / 255;
    const alpha2 = a2 / 255;
    r1 = Math.round(r1 * alpha1 + 255 * (1 - alpha1));
    g1 = Math.round(g1 * alpha1 + 255 * (1 - alpha1));
    b1 = Math.round(b1 * alpha1 + 255 * (1 - alpha1));
    r2 = Math.round(r2 * alpha2 + 255 * (1 - alpha2));
    g2 = Math.round(g2 * alpha2 + 255 * (1 - alpha2));
    b2 = Math.round(b2 * alpha2 + 255 * (1 - alpha2));
  }

  // Perceived luminosity weights: 0.299 R, 0.587 G, 0.114 B
  const y1 = 0.299 * r1 + 0.587 * g1 + 0.114 * b1;
  const y2 = 0.299 * r2 + 0.587 * g2 + 0.114 * b2;
  const dy = y1 - y2;

  // Euclidean color distance in normalized space
  const dr = (r1 - r2) / 255;
  const dg = (g1 - g2) / 255;
  const db = (b1 - b2) / 255;
  const delta = Math.sqrt(dr * dr + dg * dg + db * db) / Math.sqrt(3);

  return delta > maxDelta ? (dy >= 0 ? 1 : -1) : 0;
}

/**
 * Loads an image URL safely with CORS headers.
 */
function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (e) =>
      reject(new Error(`Failed to load image from ${url}: ${e}`));
    img.src = url;
  });
}

/**
 * Compares two images using an offscreen canvas and returns visual delta statistics + heatmap data URL.
 */
export async function generateVisualDiffHeatmap(
  beforeUrl: string,
  afterUrl: string,
  options: VisualDiffOptions = {},
): Promise<VisualDiffResult> {
  const {
    threshold = 0.08,
    alpha = 0.12,
    diffColor = [239, 68, 68], // Vibrant Tailwind Red-500
  } = options;

  const [img1, img2] = await Promise.all([
    loadImage(beforeUrl),
    loadImage(afterUrl),
  ]);

  // Target common dimensions (normalized to the larger dimension, capped at 1440w for performance)
  const maxW = Math.min(
    Math.max(img1.naturalWidth, img2.naturalWidth, 800),
    1440,
  );
  const maxH = Math.min(
    Math.max(img1.naturalHeight, img2.naturalHeight, 600),
    4000,
  );

  const canvas1 = document.createElement("canvas");
  canvas1.width = maxW;
  canvas1.height = maxH;
  const ctx1 = canvas1.getContext("2d", { willReadFrequently: true });
  if (!ctx1) throw new Error("Could not acquire 2D canvas context");

  ctx1.drawImage(img1, 0, 0, maxW, maxH);
  const data1 = ctx1.getImageData(0, 0, maxW, maxH);

  const canvas2 = document.createElement("canvas");
  canvas2.width = maxW;
  canvas2.height = maxH;
  const ctx2 = canvas2.getContext("2d", { willReadFrequently: true });
  if (!ctx2) throw new Error("Could not acquire 2D canvas context");

  ctx2.drawImage(img2, 0, 0, maxW, maxH);
  const data2 = ctx2.getImageData(0, 0, maxW, maxH);

  // Output diff canvas
  const outCanvas = document.createElement("canvas");
  outCanvas.width = maxW;
  outCanvas.height = maxH;
  const outCtx = outCanvas.getContext("2d");
  if (!outCtx) throw new Error("Could not acquire output 2D canvas context");

  const outData = outCtx.createImageData(maxW, maxH);
  const len = maxW * maxH;
  const p1 = data1.data;
  const p2 = data2.data;
  const out = outData.data;

  const [diffR, diffG, diffB] = diffColor;
  let mismatchedPixels = 0;

  for (let i = 0, pos = 0; i < len; i++, pos += 4) {
    const r1 = p1[pos];
    const g1 = p1[pos + 1];
    const b1 = p1[pos + 2];
    const a1 = p1[pos + 3];

    const r2 = p2[pos];
    const g2 = p2[pos + 1];
    const b2 = p2[pos + 2];
    const a2 = p2[pos + 3];

    const delta = colorDelta(r1, g1, b1, a1, r2, g2, b2, a2, threshold);

    if (delta !== 0) {
      // Changed pixel: draw vivid red heatmap pixel
      out[pos] = diffR;
      out[pos + 1] = diffG;
      out[pos + 2] = diffB;
      out[pos + 3] = 255;
      mismatchedPixels++;
    } else {
      // Unchanged pixel: grayscale blend of before image with dim opacity
      const gray = 0.299 * r2 + 0.587 * g2 + 0.114 * b2;
      out[pos] = Math.round(gray * alpha + 255 * (1 - alpha) * 0.1);
      out[pos + 1] = Math.round(gray * alpha + 255 * (1 - alpha) * 0.1);
      out[pos + 2] = Math.round(gray * alpha + 255 * (1 - alpha) * 0.1);
      out[pos + 3] = 255;
    }
  }

  outCtx.putImageData(outData, 0, 0);
  const diffDataUrl = outCanvas.toDataURL("image/webp", 0.85);
  const diffPercentage = Number(((mismatchedPixels / len) * 100).toFixed(2));

  return {
    diffDataUrl,
    mismatchedPixels,
    totalPixels: len,
    diffPercentage,
    width: maxW,
    height: maxH,
  };
}
