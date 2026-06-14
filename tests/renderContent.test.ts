import { afterAll, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { renderContent } from "../src/renderContent.js";
import { closeBrowser } from "../src/lib/renderPng.js";

afterAll(async () => { await closeBrowser(); });

function pngSize(b64: string) {
  const buf = Buffer.from(b64, "base64");
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), isPng: buf.subarray(1, 4).toString() === "PNG" };
}

const carousel = {
  type: "carousel",
  slides: [
    { kind: "hook", title: "Titulo de teste", body: "Linha um.\n- item de checklist" },
    { kind: "explain", title: "Como funciona", body: "Explicacao do recurso." },
    { kind: "cta", title: "Fechamento", body: "Chama no WhatsApp." },
  ],
  caption: "legenda de teste",
  hashtags: ["#teste"],
};

describe("renderContent", () => {
  it("renders a carousel into square PNGs with brand applied", async () => {
    const r = await renderContent(carousel);
    expect(r.count).toBe(3);
    expect(r.images).toHaveLength(3);
    const sz = pngSize(r.images[0]!);
    expect(sz.isPng).toBe(true);
    expect(sz.width).toBe(1080);
    expect(sz.height).toBe(1080);
    expect(r.caption).toBe("legenda de teste");
  }, 60_000);

  it("renders a single post at 1080x1080", async () => {
    const r = await renderContent({
      type: "post",
      hook: "Gancho do post",
      body: "Corpo do post de teste.",
      cta: "Chama no WhatsApp",
      caption: "legenda do post",
      hashtags: ["#post"],
    });
    expect(r.count).toBe(1);
    expect(r.images).toHaveLength(1);
    const sz = pngSize(r.images[0]!);
    expect(sz.isPng).toBe(true);
    expect(sz.width).toBe(1080);
    expect(sz.height).toBe(1080);
  }, 60_000);

  it("rejects an invalid slide kind with a ZodError", async () => {
    await expect(
      renderContent({
        ...carousel,
        slides: [
          { kind: "hook", title: "a", body: "b" },
          { kind: "bogus", title: "x", body: "y" },
          { kind: "cta", title: "c", body: "d" },
        ],
      }),
    ).rejects.toBeInstanceOf(ZodError);
  }, 60_000);
});
