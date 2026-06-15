import Handlebars from "handlebars";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import type { PostContent, CarouselContent, Slide, Theme } from "./schemas.js";

Handlebars.registerHelper("eq", (a: unknown, b: unknown) => a === b);

// Quebra um corpo de texto em linhas estruturadas para o template "brand":
// linhas iniciadas por "- " viram itens de checklist; as demais, paragrafos.
Handlebars.registerHelper("lines", (value: unknown) =>
  String(value ?? "")
    .split("\n")
    .map((raw) => {
      const text = raw.trim();
      const bullet = text.startsWith("- ");
      return { bullet, text: bullet ? text.slice(2).trim() : text };
    })
    .filter((l) => l.text.length > 0),
);

const here = dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = resolve(here, "..", "..", "templates");

const cache = new Map<string, HandlebarsTemplateDelegate>();

async function loadTemplate(name: string): Promise<HandlebarsTemplateDelegate> {
  const cached = cache.get(name);
  if (cached) return cached;
  const path = resolve(TEMPLATES_DIR, `${name}.hbs`);
  const source = await readFile(path, "utf8");
  const compiled = Handlebars.compile(source, { noEscape: false });
  cache.set(name, compiled);
  return compiled;
}

let partialsRegistered = false;
async function ensurePartials(): Promise<void> {
  if (partialsRegistered) return;
  const dir = resolve(TEMPLATES_DIR, "_partials");
  const files = await readdir(dir);
  await Promise.all(
    files
      .filter((f) => f.endsWith(".hbs"))
      .map(async (f) => {
        const name = f.replace(".hbs", "");
        const source = await readFile(resolve(dir, f), "utf8");
        Handlebars.registerPartial(name, source);
      }),
  );
  partialsRegistered = true;
}

export type TemplateName = "basic" | "minimal" | "bold" | "editorial" | "gradient" | "brand";

export interface BuildOptions {
  template?: TemplateName;
  logoDataUrl?: string;
  bgDataUrl?: string;
  customCss?: string;
  instagramHandle?: string;
  brandName?: string;
  slideHeight?: number;
  variant?: number;
}

function postTemplateName(t: TemplateName): string {
  return t === "basic" ? "post-basic" : `post-${t}`;
}

function carouselTemplateName(t: TemplateName): string {
  return t === "basic" ? "carousel-slide" : `carousel-${t}`;
}

export interface CarouselSlideInput {
  theme: Theme;
  slide: Slide;
  index: number;
  total: number;
}

export async function buildPostHtml(
  content: PostContent,
  opts: BuildOptions = {},
): Promise<string> {
  await ensurePartials();
  const tpl = await loadTemplate(postTemplateName(opts.template ?? "basic"));
  return tpl({
    ...content,
    logoDataUrl: opts.logoDataUrl,
    bgDataUrl: opts.bgDataUrl,
    customCss: opts.customCss ?? "",
    instagramHandle: opts.instagramHandle ?? "",
    brandName: opts.brandName ?? "",
    variant: opts.variant ?? 0,
  });
}

export async function buildCarouselSlideHtml(
  input: CarouselSlideInput,
  opts: BuildOptions = {},
): Promise<string> {
  await ensurePartials();
  const tpl = await loadTemplate(carouselTemplateName(opts.template ?? "basic"));
  return tpl({
    theme: input.theme,
    kind: input.slide.kind,
    title: input.slide.title,
    body: input.slide.body,
    index: input.index,
    total: input.total,
    logoDataUrl: opts.logoDataUrl,
    bgDataUrl: opts.bgDataUrl,
    customCss: opts.customCss ?? "",
    instagramHandle: opts.instagramHandle ?? "",
    brandName: opts.brandName ?? "",
    slideHeight: opts.slideHeight ?? 1350,
    variant: opts.variant ?? 0,
  });
}

export async function buildCarouselHtml(
  content: CarouselContent,
  opts: BuildOptions = {},
): Promise<string[]> {
  const total = content.slides.length;
  return Promise.all(
    content.slides.map((slide, i) =>
      buildCarouselSlideHtml(
        { theme: content.theme, slide, index: i + 1, total },
        opts,
      ),
    ),
  );
}
