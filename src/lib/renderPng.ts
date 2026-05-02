import { chromium, type Browser } from "playwright";
import type { Viewport } from "./schemas.js";

let browserPromise: Promise<Browser> | null = null;

async function getBrowser(): Promise<Browser> {
  if (!browserPromise) {
    browserPromise = chromium.launch({ headless: true });
  }
  return browserPromise;
}

export async function closeBrowser(): Promise<void> {
  if (browserPromise) {
    const b = await browserPromise;
    await b.close();
    browserPromise = null;
  }
}

export async function renderPng(
  html: string,
  viewport: Viewport,
): Promise<Buffer> {
  const browser = await getBrowser();
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  try {
    await page.setContent(html, { waitUntil: "networkidle" });
    const buffer = await page.screenshot({
      type: "png",
      omitBackground: false,
      clip: { x: 0, y: 0, width: viewport.width, height: viewport.height },
    });
    return buffer;
  } finally {
    await context.close();
  }
}
