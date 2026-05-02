import { describe, it, expect, afterAll, beforeAll } from "vitest";
import { mkdir, rm, stat, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  exportPost,
  exportCarousel,
  closeBrowser,
  PostContentSchema,
  CarouselContentSchema,
} from "../src/lib/index.js";

const TMP = resolve(process.cwd(), "output", "__test__");

beforeAll(async () => {
  await rm(TMP, { recursive: true, force: true });
  await mkdir(TMP, { recursive: true });
});

afterAll(async () => {
  await closeBrowser();
});

describe("e2e: exportPost", () => {
  it("gera png + html + json a partir do fixture", async () => {
    const raw = await readFile(
      resolve(process.cwd(), "examples", "post-fixture.json"),
      "utf8",
    );
    const content = PostContentSchema.parse(JSON.parse(raw));
    const outDir = resolve(TMP, "post");

    const result = await exportPost(content, outDir);

    const pngStat = await stat(result.png);
    expect(pngStat.size).toBeGreaterThan(1000);
    const htmlStat = await stat(result.html);
    expect(htmlStat.size).toBeGreaterThan(100);
    const jsonStat = await stat(result.json);
    expect(jsonStat.size).toBeGreaterThan(50);
  });
});

describe("e2e: exportCarousel", () => {
  it("gera 5 slides + json a partir do fixture", async () => {
    const raw = await readFile(
      resolve(process.cwd(), "examples", "carousel-fixture.json"),
      "utf8",
    );
    const content = CarouselContentSchema.parse(JSON.parse(raw));
    const outDir = resolve(TMP, "carousel");

    const result = await exportCarousel(content, outDir);

    expect(result.slides).toHaveLength(5);
    for (const slide of result.slides) {
      const pngStat = await stat(slide.png);
      expect(pngStat.size).toBeGreaterThan(1000);
      const htmlStat = await stat(slide.html);
      expect(htmlStat.size).toBeGreaterThan(100);
    }
    const jsonStat = await stat(result.json);
    expect(jsonStat.size).toBeGreaterThan(100);
  });
});
