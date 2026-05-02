import Handlebars from "handlebars";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import type {
  PostContent,
  CarouselContent,
  Slide,
  Theme,
} from "./schemas.js";

Handlebars.registerHelper("eq", (a: unknown, b: unknown) => a === b);

const here = dirname(fileURLToPath(import.meta.url));
// dist/lib/buildHtml.js → ../../templates  (two up from dist/lib)
// src/lib/buildHtml.ts (via tsx) → ../../templates (two up from src/lib)
const TEMPLATES_DIR = resolve(here, "..", "..", "templates");

const cache = new Map<string, HandlebarsTemplateDelegate>();

async function loadTemplate(
  name: string,
): Promise<HandlebarsTemplateDelegate> {
  const cached = cache.get(name);
  if (cached) return cached;
  const path = resolve(TEMPLATES_DIR, `${name}.hbs`);
  const source = await readFile(path, "utf8");
  const compiled = Handlebars.compile(source, { noEscape: false });
  cache.set(name, compiled);
  return compiled;
}

export interface CarouselSlideInput {
  theme: Theme;
  slide: Slide;
  index: number;
  total: number;
}

export async function buildPostHtml(content: PostContent): Promise<string> {
  const tpl = await loadTemplate("post-basic");
  return tpl(content);
}

export async function buildCarouselSlideHtml(
  input: CarouselSlideInput,
): Promise<string> {
  const tpl = await loadTemplate("carousel-slide");
  return tpl({
    theme: input.theme,
    kind: input.slide.kind,
    title: input.slide.title,
    body: input.slide.body,
    index: input.index,
    total: input.total,
  });
}

export async function buildCarouselHtml(
  content: CarouselContent,
): Promise<string[]> {
  const total = content.slides.length;
  return Promise.all(
    content.slides.map((slide, i) =>
      buildCarouselSlideHtml({
        theme: content.theme,
        slide,
        index: i + 1,
        total,
      }),
    ),
  );
}
