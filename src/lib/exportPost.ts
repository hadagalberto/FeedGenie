import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  POST_VIEWPORT,
  CAROUSEL_VIEWPORT,
  type PostContent,
  type CarouselContent,
  type Viewport,
} from "./schemas.js";
import { buildPostHtml, buildCarouselHtml, type BuildOptions } from "./buildHtml.js";
import { renderPng } from "./renderPng.js";

export interface PostExport {
  png: string;
  html: string;
  json: string;
}

export interface CarouselExport {
  slides: Array<{ png: string; html: string }>;
  json: string;
}

async function ensureDir(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
}

export async function exportPost(
  content: PostContent,
  outDir: string,
  opts: BuildOptions = {},
): Promise<PostExport> {
  await ensureDir(outDir);
  const html = await buildPostHtml(content, opts);
  const png = await renderPng(html, POST_VIEWPORT);

  const pngPath = resolve(outDir, "post.png");
  const htmlPath = resolve(outDir, "post.html");
  const jsonPath = resolve(outDir, "post.json");

  await writeFile(pngPath, png);
  await writeFile(htmlPath, html, "utf8");
  await writeFile(jsonPath, JSON.stringify(content, null, 2), "utf8");

  return { png: pngPath, html: htmlPath, json: jsonPath };
}

export async function exportCarousel(
  content: CarouselContent,
  outDir: string,
  opts: BuildOptions = {},
  viewport: Viewport = CAROUSEL_VIEWPORT,
): Promise<CarouselExport> {
  await ensureDir(outDir);
  const htmls = await buildCarouselHtml(content, opts);
  const slides: Array<{ png: string; html: string }> = [];

  for (let i = 0; i < htmls.length; i++) {
    const html = htmls[i]!;
    const png = await renderPng(html, viewport);
    const num = String(i + 1).padStart(2, "0");
    const pngPath = resolve(outDir, `slide-${num}.png`);
    const htmlPath = resolve(outDir, `slide-${num}.html`);
    await writeFile(pngPath, png);
    await writeFile(htmlPath, html, "utf8");
    slides.push({ png: pngPath, html: htmlPath });
  }

  const jsonPath = resolve(outDir, "carousel.json");
  await writeFile(jsonPath, JSON.stringify(content, null, 2), "utf8");

  return { slides, json: jsonPath };
}
