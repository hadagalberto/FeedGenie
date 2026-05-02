import { describe, it, expect, afterAll } from "vitest";
import { renderPng, closeBrowser } from "../src/lib/renderPng.js";
import { POST_VIEWPORT } from "../src/lib/schemas.js";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const sampleHtml = `<!doctype html><html><head><style>
  html, body { width: 1080px; height: 1080px; margin: 0; background: #0F172A; color: #fff; }
  body { display: flex; align-items: center; justify-content: center; font-family: sans-serif; font-size: 80px; }
</style></head><body>Olá FeedGenie</body></html>`;

describe("renderPng", () => {
  afterAll(async () => {
    await closeBrowser();
  });

  it("retorna buffer com assinatura PNG", async () => {
    const buf = await renderPng(sampleHtml, POST_VIEWPORT);
    expect(buf.subarray(0, 8).equals(PNG_SIGNATURE)).toBe(true);
  });

  it("respeita dimensões do viewport (lê IHDR)", async () => {
    const buf = await renderPng(sampleHtml, POST_VIEWPORT);
    // PNG IHDR width @ bytes 16-19, height @ bytes 20-23 (big endian)
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    expect(width).toBe(POST_VIEWPORT.width);
    expect(height).toBe(POST_VIEWPORT.height);
  });
});
