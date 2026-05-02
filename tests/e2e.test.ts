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

describe("exportPost — templates V2", () => {
  it("gradient: gera post.png não-zero", async () => {
    const raw = await readFile(
      resolve(process.cwd(), "examples", "post-fixture.json"),
      "utf8",
    );
    const content = PostContentSchema.parse(JSON.parse(raw));
    const outDir = resolve(TMP, "gradient-post");

    const result = await exportPost(content, outDir, { template: "gradient" });

    const stat1 = await stat(result.png);
    expect(stat1.size).toBeGreaterThan(0);
  }, 30_000);

  it("editorial: gera post.png sem bgDataUrl (fallback degradê)", async () => {
    const raw = await readFile(
      resolve(process.cwd(), "examples", "post-fixture.json"),
      "utf8",
    );
    const content = PostContentSchema.parse(JSON.parse(raw));
    const outDir = resolve(TMP, "editorial-post");

    const result = await exportPost(content, outDir, { template: "editorial" });

    const stat1 = await stat(result.png);
    expect(stat1.size).toBeGreaterThan(0);
  }, 30_000);

  it("minimal: gera post.png não-zero", async () => {
    const raw = await readFile(
      resolve(process.cwd(), "examples", "post-fixture.json"),
      "utf8",
    );
    const content = PostContentSchema.parse(JSON.parse(raw));
    const outDir = resolve(TMP, "minimal-post");

    const result = await exportPost(content, outDir, { template: "minimal" });

    const stat1 = await stat(result.png);
    expect(stat1.size).toBeGreaterThan(0);
  }, 30_000);

  it("bold: gera post.png não-zero", async () => {
    const raw = await readFile(
      resolve(process.cwd(), "examples", "post-fixture.json"),
      "utf8",
    );
    const content = PostContentSchema.parse(JSON.parse(raw));
    const outDir = resolve(TMP, "bold-post");

    const result = await exportPost(content, outDir, { template: "bold" });

    const stat1 = await stat(result.png);
    expect(stat1.size).toBeGreaterThan(0);
  }, 30_000);
});

describe("exportCarousel — templates V2", () => {
  it("minimal: gera slides não-zero", async () => {
    const raw = await readFile(
      resolve(process.cwd(), "examples", "carousel-fixture.json"),
      "utf8",
    );
    const content = CarouselContentSchema.parse(JSON.parse(raw));
    const outDir = resolve(TMP, "minimal-carousel");

    const result = await exportCarousel(content, outDir, { template: "minimal" });

    expect(result.slides).toHaveLength(5);
    const stat1 = await stat(result.slides[0]!.png);
    expect(stat1.size).toBeGreaterThan(0);
  }, 60_000);

  it("bold: gera slides não-zero", async () => {
    const raw = await readFile(
      resolve(process.cwd(), "examples", "carousel-fixture.json"),
      "utf8",
    );
    const content = CarouselContentSchema.parse(JSON.parse(raw));
    const outDir = resolve(TMP, "bold-carousel");

    const result = await exportCarousel(content, outDir, { template: "bold" });

    const stat1 = await stat(result.slides[0]!.png);
    expect(stat1.size).toBeGreaterThan(0);
  }, 60_000);
});
