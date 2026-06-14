#!/usr/bin/env node
import { Command } from "commander";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { createInterface } from "node:readline/promises";
import {
  ContentSchema,
  PostContentSchema,
  CarouselContentSchema,
  BrandConfigSchema,
  CAROUSEL_VIEWPORT,
  type BrandConfig,
} from "./lib/schemas.js";
import {
  buildPostHtml,
  buildCarouselHtml,
} from "./lib/buildHtml.js";
import { renderPng, closeBrowser } from "./lib/renderPng.js";
import { exportPost, exportCarousel } from "./lib/exportPost.js";
import { resolveAssets } from "./lib/resolveAssets.js";
import type { BuildOptions, TemplateName } from "./lib/buildHtml.js";
import { loadConfig } from "./lib/loadConfig.js";

async function readContent(path: string) {
  const raw = await readFile(path, "utf8");
  const parsed = JSON.parse(raw);
  return ContentSchema.parse(parsed);
}

async function ensureDir(path: string) {
  await mkdir(path, { recursive: true });
}

const program = new Command();

program
  .name("feedgenie")
  .description("Pipeline de posts de Instagram (post + carrossel)")
  .version("0.1.0");

program
  .command("build-html")
  .description("Renderiza o HTML do conteúdo (sem imagem)")
  .requiredOption("--content <file>", "Arquivo JSON com PostContent ou CarouselContent")
  .requiredOption("--out <path>", "Arquivo .html (post) ou diretório (carrossel)")
  .option("--template <name>", "Template: basic|minimal|bold|editorial|gradient")
  .option("--logo <path>", "Caminho da logo (override do config)")
  .option("--no-logo", "Desativa logo mesmo que config.logoPath esteja definido")
  .option("--bg <path>", "Caminho da imagem de fundo (editorial)")
  .action(async (opts: {
    content: string;
    out: string;
    template?: string;
    logo?: string | boolean;
    bg?: string;
  }) => {
    const content = await readContent(resolve(opts.content));
    const config = await loadConfig();
    const carouselViewport = config?.format === "square" ? { width: 1080, height: 1080 } : CAROUSEL_VIEWPORT;

    const logoPath =
      opts.logo === false
        ? undefined
        : typeof opts.logo === "string"
          ? opts.logo
          : config?.logoPath;
    const bgPath = opts.bg ?? config?.backgroundImagePath;
    const assets = await resolveAssets({ logoPath, bgPath });

    const buildOpts: BuildOptions = {
      template: (opts.template ?? config?.template ?? "basic") as TemplateName,
      customCss: config?.customCss ?? "",
      instagramHandle: config?.instagramHandle ?? "",
      brandName: config?.brandName ?? "",
      slideHeight: carouselViewport.height,
      ...assets,
    };

    if (content.type === "post") {
      const html = await buildPostHtml(content, buildOpts);
      const outPath = resolve(opts.out);
      await ensureDir(dirname(outPath));
      await writeFile(outPath, html, "utf8");
      console.log(`HTML escrito em ${outPath}`);
    } else {
      const htmls = await buildCarouselHtml(content, buildOpts);
      const outDir = resolve(opts.out);
      await ensureDir(outDir);
      for (let i = 0; i < htmls.length; i++) {
        const num = String(i + 1).padStart(2, "0");
        const file = resolve(outDir, `slide-${num}.html`);
        await writeFile(file, htmls[i]!, "utf8");
        console.log(`HTML escrito em ${file}`);
      }
    }
  });

program
  .command("render")
  .description("Renderiza PNG (e arquivos auxiliares) do conteúdo")
  .requiredOption("--content <file>", "Arquivo JSON com PostContent ou CarouselContent")
  .requiredOption("--out <dir>", "Diretório de saída")
  .option("--template <name>", "Template: basic|minimal|bold|editorial|gradient")
  .option("--logo <path>", "Caminho da logo (override do config)")
  .option("--no-logo", "Desativa logo mesmo que config.logoPath esteja definido")
  .option("--bg <path>", "Caminho da imagem de fundo (editorial)")
  .action(async (opts: {
    content: string;
    out: string;
    template?: string;
    logo?: string | boolean;
    bg?: string;
  }) => {
    const content = await readContent(resolve(opts.content));
    const outDir = resolve(opts.out);
    const config = await loadConfig();
    const carouselViewport = config?.format === "square" ? { width: 1080, height: 1080 } : CAROUSEL_VIEWPORT;

    const logoPath =
      opts.logo === false
        ? undefined
        : typeof opts.logo === "string"
          ? opts.logo
          : config?.logoPath;
    const bgPath = opts.bg ?? config?.backgroundImagePath;
    const assets = await resolveAssets({ logoPath, bgPath });

    const buildOpts: BuildOptions = {
      template: (opts.template ?? config?.template ?? "basic") as TemplateName,
      customCss: config?.customCss ?? "",
      instagramHandle: config?.instagramHandle ?? "",
      brandName: config?.brandName ?? "",
      slideHeight: carouselViewport.height,
      ...assets,
    };

    try {
      if (content.type === "post") {
        const result = await exportPost(content, outDir, buildOpts);
        console.log("Post gerado:");
        console.log(`  PNG:  ${result.png}`);
        console.log(`  HTML: ${result.html}`);
        console.log(`  JSON: ${result.json}`);
      } else {
        const result = await exportCarousel(content, outDir, buildOpts, carouselViewport);
        console.log(`Carrossel com ${result.slides.length} slide(s):`);
        for (const slide of result.slides) {
          console.log(`  ${slide.png}`);
        }
        console.log(`  JSON: ${result.json}`);
      }
    } finally {
      await closeBrowser();
    }
  });

program
  .command("validate")
  .description("Valida um arquivo de conteúdo contra os schemas")
  .requiredOption("--content <file>", "Arquivo JSON")
  .action(async (opts: { content: string }) => {
    const raw = await readFile(resolve(opts.content), "utf8");
    const parsed = JSON.parse(raw);
    if (parsed.type === "post") {
      PostContentSchema.parse(parsed);
    } else if (parsed.type === "carousel") {
      CarouselContentSchema.parse(parsed);
    } else {
      throw new Error(`type desconhecido: ${parsed.type}`);
    }
    console.log("Conteúdo válido.");
  });

const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

async function ask(rl: Awaited<ReturnType<typeof createInterface>>, question: string, fallback = ""): Promise<string> {
  const label = fallback ? `${question} [${fallback}]: ` : `${question}: `;
  const answer = (await rl.question(label)).trim();
  return answer || fallback;
}

async function askColor(rl: Awaited<ReturnType<typeof createInterface>>, question: string, fallback: string): Promise<string> {
  while (true) {
    const val = await ask(rl, question, fallback);
    if (HEX_RE.test(val)) return val;
    console.log("  Cor inválida — use formato hex: #RGB ou #RRGGBB");
  }
}

async function askTone(rl: Awaited<ReturnType<typeof createInterface>>): Promise<BrandConfig["tone"]> {
  const valid = ["educativo", "venda", "storytelling", "autoridade"] as const;
  while (true) {
    const val = await ask(rl, "Tom padrão (educativo/venda/storytelling/autoridade)", "educativo");
    if ((valid as readonly string[]).includes(val)) return val as BrandConfig["tone"];
    console.log("  Tom inválido. Opções: educativo, venda, storytelling, autoridade");
  }
}

program
  .command("init")
  .description("Configura os dados padrão da marca em feedgenie.config.json")
  .option("--out <file>", "Caminho do arquivo de config", "feedgenie.config.json")
  .action(async (opts: { out: string }) => {
    const outPath = resolve(opts.out);
    let existing: Partial<BrandConfig> = {};
    try {
      const raw = await readFile(outPath, "utf8");
      existing = JSON.parse(raw) as Partial<BrandConfig>;
    } catch {
      // no existing config
    }

    const rl = createInterface({ input: process.stdin, output: process.stdout });
    console.log("\nFeedGenie — configuração da marca");
    console.log("==================================");
    console.log("Pressione Enter para manter o valor atual (mostrado entre [ ]).\n");

    const brandName = await ask(rl, "Nome da marca / página", existing.brandName ?? "");
    const niche = await ask(rl, "Nicho (ex: salgados, gráficas, saúde)", existing.niche ?? "");
    const tone = await askTone(rl);
    const primaryColor = await askColor(rl, "Cor principal (hex)", existing.primaryColor ?? "#0F172A");
    const accentColor = await askColor(rl, "Cor destaque (hex)", existing.accentColor ?? "#F59E0B");
    const fontFamily = await ask(rl, "Família tipográfica CSS", existing.fontFamily ?? "Inter, 'Segoe UI', system-ui, sans-serif");
    const hashtagsRaw = await ask(rl, "Hashtags padrão (separadas por espaço)", (existing.defaultHashtags ?? []).join(" "));
    const defaultHashtags = hashtagsRaw.split(/\s+/).filter(Boolean);
    const audience = await ask(rl, "Público-alvo (descrição livre)", existing.audience ?? "");
    const voiceNotes = await ask(rl, "Tom de voz / observações (ex: linguagem informal, segunda pessoa)", existing.voiceNotes ?? "");
    const instagramHandle = await ask(rl, "Instagram handle (ex: @suamarca)", existing.instagramHandle ?? "");

    const templateChoices = ["basic", "minimal", "bold", "editorial", "gradient", "brand"];
    let template = await ask(rl, "Template padrão (basic/minimal/bold/editorial/gradient/brand)", existing.template ?? "basic");
    while (!templateChoices.includes(template)) {
      console.log("  Template inválido. Opções: " + templateChoices.join(", "));
      template = await ask(rl, "Template padrão", "basic");
    }
    const formatChoices = ["portrait", "square"];
    let format = await ask(rl, "Formato (portrait=1080x1350 / square=1080x1080)", existing.format ?? "portrait");
    while (!formatChoices.includes(format)) {
      console.log("  Formato inválido. Opções: portrait, square");
      format = await ask(rl, "Formato", "portrait");
    }
    const logoPath = await ask(rl, "Caminho da logo (ex: ./assets/logo.png)", existing.logoPath ?? "");
    const backgroundImagePath = await ask(rl, "Imagem de fundo editorial (ex: ./assets/bg.jpg)", existing.backgroundImagePath ?? "");
    const customCss = await ask(rl, "CSS customizado extra (vazio = nenhum)", existing.customCss ?? "");

    rl.close();

    const config = BrandConfigSchema.parse({
      brandName,
      niche,
      tone,
      primaryColor,
      accentColor,
      fontFamily,
      defaultHashtags,
      audience,
      voiceNotes,
      instagramHandle,
      template,
      format,
      logoPath: logoPath || undefined,
      backgroundImagePath: backgroundImagePath || undefined,
      customCss,
    });

    await writeFile(outPath, JSON.stringify(config, null, 2), "utf8");
    console.log(`\nConfiguração salva em ${outPath}`);
    console.log("Dica: execute 'npx feedgenie init' novamente para atualizar.");
  });

program.parseAsync().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
