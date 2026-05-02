#!/usr/bin/env node
import { Command } from "commander";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import {
  ContentSchema,
  PostContentSchema,
  CarouselContentSchema,
} from "./lib/schemas.js";
import {
  buildPostHtml,
  buildCarouselHtml,
} from "./lib/buildHtml.js";
import { renderPng, closeBrowser } from "./lib/renderPng.js";
import { exportPost, exportCarousel } from "./lib/exportPost.js";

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
  .action(async (opts: { content: string; out: string }) => {
    const content = await readContent(resolve(opts.content));
    if (content.type === "post") {
      const html = await buildPostHtml(content);
      const outPath = resolve(opts.out);
      await ensureDir(dirname(outPath));
      await writeFile(outPath, html, "utf8");
      console.log(`HTML escrito em ${outPath}`);
    } else {
      const htmls = await buildCarouselHtml(content);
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
  .action(async (opts: { content: string; out: string }) => {
    const content = await readContent(resolve(opts.content));
    const outDir = resolve(opts.out);
    try {
      if (content.type === "post") {
        const result = await exportPost(content, outDir);
        console.log("Post gerado:");
        console.log(`  PNG:  ${result.png}`);
        console.log(`  HTML: ${result.html}`);
        console.log(`  JSON: ${result.json}`);
      } else {
        const result = await exportCarousel(content, outDir);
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

program.parseAsync().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
