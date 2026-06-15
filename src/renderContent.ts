import { loadConfig } from "./lib/loadConfig.js";
import { resolveAssets } from "./lib/resolveAssets.js";
import {
  buildCarouselHtml,
  buildPostHtml,
  type BuildOptions,
  type TemplateName,
} from "./lib/buildHtml.js";
import { renderPng } from "./lib/renderPng.js";
import {
  CarouselContentSchema,
  PostContentSchema,
  CAROUSEL_VIEWPORT,
  POST_VIEWPORT,
  type Viewport,
} from "./lib/schemas.js";

export interface RenderResult {
  count: number;
  images: string[]; // base64 PNGs
  caption: string;
  hashtags: string[];
}

// Quantidade de estilos de onda no template carousel-brand.hbs.
const WAVE_VARIANTS = 5;

// Escolhe um estilo de onda de forma DETERMINISTICA a partir do conteudo:
// mesmo tema -> mesma onda (estavel em re-renders); temas diferentes -> ondas
// diferentes (perfil variado). Sem aleatoriedade (reproduzivel).
function pickVariant(seed: string | undefined): number {
  const s = String(seed ?? "");
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % WAVE_VARIANTS;
}

export async function renderContent(body: unknown): Promise<RenderResult> {
  const config = await loadConfig();
  if (!config) {
    throw new Error(
      "feedgenie.config.json nao encontrado ou invalido — o render service exige a config de marca.",
    );
  }

  const carouselViewport: Viewport =
    config.format === "square" ? { width: 1080, height: 1080 } : CAROUSEL_VIEWPORT;

  const assets = await resolveAssets({
    logoPath: config.logoPath,
    bgPath: config.backgroundImagePath,
  });

  const buildOpts: BuildOptions = {
    template: config.template as TemplateName,
    customCss: config.customCss,
    instagramHandle: config.instagramHandle,
    brandName: config.brandName,
    slideHeight: carouselViewport.height,
    ...assets,
  };

  // Brand theme comes from config and is injected AFTER the caller's body,
  // so a caller can never override the visual brand.
  const theme = {
    primaryColor: config.primaryColor,
    accentColor: config.accentColor,
    fontFamily: config.fontFamily,
    tone: config.tone,
    niche: config.niche,
  };

  const raw = (body ?? {}) as Record<string, unknown>;
  const content = { ...raw, theme };

  if (raw.type === "post") {
    const parsed = PostContentSchema.parse(content);
    buildOpts.variant = pickVariant(parsed.hook || parsed.caption);
    const html = await buildPostHtml(parsed, buildOpts);
    const png = await renderPng(html, POST_VIEWPORT);
    return { count: 1, images: [png.toString("base64")], caption: parsed.caption, hashtags: parsed.hashtags };
  }

  const parsed = CarouselContentSchema.parse(content);
  buildOpts.variant = pickVariant((parsed.slides[0] && parsed.slides[0].title) || parsed.caption);
  const htmls = await buildCarouselHtml(parsed, buildOpts);
  const images: string[] = [];
  for (const html of htmls) {
    const png = await renderPng(html, carouselViewport);
    images.push(png.toString("base64"));
  }
  return { count: images.length, images, caption: parsed.caption, hashtags: parsed.hashtags };
}
