import * as cheerio from "cheerio";
import { createHash } from "crypto";

export interface NormalizedPageContent {
  cleanHtml: string;
  cleanText: string;
  headings: string[];
  pricingBlocks: string[];
  ctaButtons: string[];
  sha256Hash: string;
}

export function normalizeHtml(rawHtml: string): NormalizedPageContent {
  const $ = cheerio.load(rawHtml);

  // 1. Remove non-content & dynamic elements
  $(
    "script, style, noscript, iframe, svg, canvas, link, meta, " +
      "#onetrust-consent-sdk, .cookie-banner, [id*='cookie'], [class*='cookie'], " +
      "[id*='drift'], [id*='intercom'], [id*='hubspot'], [class*='modal-overlay']",
  ).remove();

  // 2. Remove dynamic & noise attributes
  $("*").each((_, elem) => {
    if (elem.type === "tag") {
      const attribs = elem.attribs || {};
      for (const attr of Object.keys(attribs)) {
        if (
          attr.startsWith("data-") ||
          attr.startsWith("aria-") ||
          attr === "nonce" ||
          attr === "tabindex" ||
          attr === "style" ||
          attr.includes("csrf") ||
          attr.includes("token")
        ) {
          $(elem).removeAttr(attr);
        }
      }
    }
  });

  // 3. Extract semantic structural elements
  const headings: string[] = [];
  $("h1, h2, h3").each((_, el) => {
    const text = $(el).text().trim().replace(/\s+/g, " ");
    if (text) headings.push(text);
  });

  const pricingBlocks: string[] = [];
  $(
    "[class*='pricing'], [class*='price'], [id*='pricing'], [class*='plan'], [class*='tier']",
  ).each((_, el) => {
    const text = $(el).text().trim().replace(/\s+/g, " ");
    if (text && text.length < 500) pricingBlocks.push(text);
  });

  const ctaButtons: string[] = [];
  $("button, a[class*='btn'], a[class*='button']").each((_, el) => {
    const text = $(el).text().trim().replace(/\s+/g, " ");
    if (text && text.length < 60) ctaButtons.push(text);
  });

  // 4. Generate clean text representation
  const cleanText = $("body")
    .text()
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join("\n");

  const cleanHtml = $.html("body");
  let sha256Hash = "";
  try {
    const { createHash } = require("crypto");
    sha256Hash = createHash("sha256").update(cleanText).digest("hex");
  } catch {
    let hash = 0;
    for (let i = 0; i < cleanText.length; i++) {
      const char = cleanText.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash |= 0;
    }
    sha256Hash = Math.abs(hash).toString(16).padStart(16, "0");
  }

  return {
    cleanHtml,
    cleanText,
    headings,
    pricingBlocks,
    ctaButtons,
    sha256Hash,
  };
}
