# FeedGenie V2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar 4 novos templates de layout (minimal, bold, editorial, gradient), suporte a logo da marca, imagem de fundo para o template editorial e injeção de CSS customizado via `feedgenie.config.json` ou flags da CLI.

**Architecture:** Arquivos `.hbs` separados por template (`post-{name}.hbs` + `carousel-{name}.hbs`), com partials Handlebars compartilhados em `templates/_partials/`. Um helper `resolveAssets()` converte `logoPath`/`bgPath` para base64 data URL **antes** de chamar `buildHtml`, mantendo-o síncrono. `BuildOptions` flui de `cli.ts` → `exportPost.ts` → `buildHtml.ts`.

**Tech Stack:** Node.js 20, TypeScript, Handlebars 4, Playwright, Zod, Vitest, Commander.

---

## File Map

| Arquivo | Ação | Responsabilidade |
|---|---|---|
| `src/lib/schemas.ts` | Modificar | Adicionar 4 campos a BrandConfigSchema |
| `src/lib/resolveAssets.ts` | Criar | Converter logoPath/bgPath → base64 data URL |
| `src/lib/buildHtml.ts` | Modificar | Aceitar BuildOptions, registrar partials, rotear template |
| `src/lib/exportPost.ts` | Modificar | Receber e passar BuildOptions |
| `src/lib/index.ts` | Modificar | Exportar BuildOptions e resolveAssets |
| `src/cli.ts` | Modificar | Flags --template/--logo/--no-logo/--bg; init wizard |
| `templates/_partials/logo.hbs` | Criar | Bloco de logo condicional |
| `templates/_partials/footer.hbs` | Criar | Rodapé feedgenie + handle |
| `templates/_partials/slide-counter.hbs` | Criar | Contador NICHO · SLIDE N/M |
| `templates/post-minimal.hbs` | Criar | Post 1080×1080 minimal |
| `templates/post-bold.hbs` | Criar | Post 1080×1080 bold |
| `templates/post-editorial.hbs` | Criar | Post 1080×1080 editorial |
| `templates/post-gradient.hbs` | Criar | Post 1080×1080 gradient |
| `templates/carousel-minimal.hbs` | Criar | Slide 1080×1350 minimal |
| `templates/carousel-bold.hbs` | Criar | Slide 1080×1350 bold |
| `templates/carousel-editorial.hbs` | Criar | Slide 1080×1350 editorial |
| `templates/carousel-gradient.hbs` | Criar | Slide 1080×1350 gradient |
| `tests/schemas.test.ts` | Modificar | Testes dos novos campos de BrandConfig |
| `tests/buildHtml.test.ts` | Modificar | Testes de BuildOptions, logo, customCss |
| `tests/e2e.test.ts` | Modificar | Testes e2e de gradient e editorial |

---

## Task 1: Schema — campos novos em BrandConfig

**Files:**
- Modify: `src/lib/schemas.ts`
- Modify: `tests/schemas.test.ts`

- [ ] **Step 1: Escrever testes falhando para os novos campos**

Abra `tests/schemas.test.ts` e adicione ao final do arquivo:

```ts
describe("BrandConfigSchema — campos V2", () => {
  const base = {
    brandName: "Marca",
    niche: "tech",
    tone: "educativo" as const,
    primaryColor: "#1E1B4B",
    accentColor: "#FACC15",
  };

  it("aceita template válido", () => {
    expect(() =>
      BrandConfigSchema.parse({ ...base, template: "bold" }),
    ).not.toThrow();
  });

  it("rejeita template desconhecido", () => {
    expect(() =>
      BrandConfigSchema.parse({ ...base, template: "futurista" }),
    ).toThrow();
  });

  it("template default é 'basic'", () => {
    const cfg = BrandConfigSchema.parse(base);
    expect(cfg.template).toBe("basic");
  });

  it("aceita logoPath opcional", () => {
    const cfg = BrandConfigSchema.parse({ ...base, logoPath: "./logo.png" });
    expect(cfg.logoPath).toBe("./logo.png");
  });

  it("customCss default é string vazia", () => {
    const cfg = BrandConfigSchema.parse(base);
    expect(cfg.customCss).toBe("");
  });
});
```

Certifique-se de que `BrandConfigSchema` está importado no topo do arquivo.

- [ ] **Step 2: Rodar e confirmar falha**

```bash
cd E:\source\source\repos\FeedGenie
npx vitest run tests/schemas.test.ts 2>&1
```

Esperado: 5 falhas sobre campos inexistentes.

- [ ] **Step 3: Implementar os novos campos em schemas.ts**

Leia `src/lib/schemas.ts`. Substitua o bloco `BrandConfigSchema` existente:

```ts
export const BrandConfigSchema = z.object({
  brandName: z.string().min(1),
  niche: z.string().min(1),
  tone: ToneSchema,
  primaryColor: hexColor,
  accentColor: hexColor,
  fontFamily: z.string().min(1).default("Inter, 'Segoe UI', system-ui, sans-serif"),
  defaultHashtags: z.array(z.string().regex(/^#?[\wÀ-ſ]+$/)).max(30).default([]),
  voiceNotes: z.string().default(""),
  audience: z.string().default(""),
  instagramHandle: z.string().default(""),
  template: z.enum(["basic", "minimal", "bold", "editorial", "gradient"]).default("basic"),
  logoPath: z.string().optional(),
  backgroundImagePath: z.string().optional(),
  customCss: z.string().default(""),
});
export type BrandConfig = z.infer<typeof BrandConfigSchema>;
```

- [ ] **Step 4: Rodar e confirmar verde**

```bash
npx vitest run tests/schemas.test.ts 2>&1
```

Esperado: todos os testes passando.

- [ ] **Step 5: Commit**

```bash
git add src/lib/schemas.ts tests/schemas.test.ts
git commit -m "feat(v2): add template/logo/customCss fields to BrandConfigSchema"
```

---

## Task 2: resolveAssets helper

**Files:**
- Create: `src/lib/resolveAssets.ts`
- Create: `tests/resolveAssets.test.ts`

- [ ] **Step 1: Criar o arquivo de testes**

Crie `tests/resolveAssets.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { resolve } from "node:path";
import { resolveAssets } from "../src/lib/resolveAssets.js";

const FIXTURES_DIR = resolve(process.cwd(), "tests", "fixtures");

describe("resolveAssets", () => {
  it("retorna objeto vazio quando sem paths", async () => {
    const result = await resolveAssets({});
    expect(result).toEqual({});
  });

  it("converte logoPath para data URL PNG", async () => {
    const result = await resolveAssets({
      logoPath: resolve(FIXTURES_DIR, "logo.png"),
    });
    expect(result.logoDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(result.logoDataUrl!.length).toBeGreaterThan(50);
  });

  it("converte bgPath para data URL JPEG", async () => {
    const result = await resolveAssets({
      bgPath: resolve(FIXTURES_DIR, "bg.jpg"),
    });
    expect(result.bgDataUrl).toMatch(/^data:image\/jpeg;base64,/);
  });

  it("lança ENOENT para arquivo inexistente", async () => {
    await expect(
      resolveAssets({ logoPath: "/nao/existe.png" }),
    ).rejects.toThrow(/ENOENT/);
  });
});
```

- [ ] **Step 2: Criar fixtures de imagem para os testes**

```bash
cd E:\source\source\repos\FeedGenie
mkdir -p tests/fixtures
npx tsx -e "
import { createCanvas } from 'node:canvas';
" 2>/dev/null || true
```

Como o projeto não tem `canvas`, crie os fixtures com Playwright (já instalado):

```bash
npx tsx -e "
import { chromium } from 'playwright';
import { writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const b = await chromium.launch();
const p = await b.newPage();
await p.setContent('<html><body style=\"background:#ff0000;width:100px;height:100px\"></body></html>');
const png = await p.screenshot({ clip: { x:0,y:0,width:10,height:10 } });
await mkdir('tests/fixtures', { recursive: true });
await writeFile('tests/fixtures/logo.png', png);
await writeFile('tests/fixtures/bg.jpg', png);
await b.close();
console.log('fixtures criados');
" 2>&1
```

- [ ] **Step 3: Rodar e confirmar falha**

```bash
npx vitest run tests/resolveAssets.test.ts 2>&1
```

Esperado: erro de módulo não encontrado.

- [ ] **Step 4: Implementar resolveAssets.ts**

Crie `src/lib/resolveAssets.ts`:

```ts
import { readFile } from "node:fs/promises";

export interface ResolvedAssets {
  logoDataUrl?: string;
  bgDataUrl?: string;
}

export async function resolveAssets(opts: {
  logoPath?: string;
  bgPath?: string;
}): Promise<ResolvedAssets> {
  const result: ResolvedAssets = {};

  if (opts.logoPath) {
    const buf = await readFile(opts.logoPath);
    result.logoDataUrl = `data:${mimeFor(opts.logoPath)};base64,${buf.toString("base64")}`;
  }

  if (opts.bgPath) {
    const buf = await readFile(opts.bgPath);
    result.bgDataUrl = `data:${mimeFor(opts.bgPath)};base64,${buf.toString("base64")}`;
  }

  return result;
}

function mimeFor(filePath: string): string {
  const ext = filePath.toLowerCase().split(".").pop() ?? "";
  const map: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    svg: "image/svg+xml",
    webp: "image/webp",
  };
  return map[ext] ?? "image/png";
}
```

- [ ] **Step 5: Rodar e confirmar verde**

```bash
npx vitest run tests/resolveAssets.test.ts 2>&1
```

Esperado: 4 testes passando.

- [ ] **Step 6: Commit**

```bash
git add src/lib/resolveAssets.ts tests/resolveAssets.test.ts tests/fixtures/
git commit -m "feat(v2): add resolveAssets helper for logo/bg base64 conversion"
```

---

## Task 3: Handlebars partials

**Files:**
- Create: `templates/_partials/logo.hbs`
- Create: `templates/_partials/footer.hbs`
- Create: `templates/_partials/slide-counter.hbs`

Estes arquivos não têm testes unitários próprios — serão exercitados pelos testes de templates.

- [ ] **Step 1: Criar templates/_partials/logo.hbs**

```hbs
{{#if logoDataUrl}}
<div class="logo-block">
  <img src="{{{logoDataUrl}}}" alt="logo" class="logo" />
</div>
{{/if}}
```

- [ ] **Step 2: Criar templates/_partials/footer.hbs**

```hbs
<footer class="footer">
  <span class="footer-brand">feedgenie</span>
  {{#if instagramHandle}}<span class="footer-handle">{{instagramHandle}}</span>{{/if}}
</footer>
```

- [ ] **Step 3: Criar templates/_partials/slide-counter.hbs**

```hbs
<div class="slide-counter">
  <span class="slide-niche">{{theme.niche}}</span>
  <span class="slide-sep"> · </span>
  <span class="slide-num">SLIDE {{index}}/{{total}}</span>
</div>
```

- [ ] **Step 4: Commit**

```bash
git add templates/_partials/
git commit -m "feat(v2): add Handlebars partials (logo, footer, slide-counter)"
```

---

## Task 4: Atualizar buildHtml.ts — BuildOptions + partials + roteamento

**Files:**
- Modify: `src/lib/buildHtml.ts`
- Modify: `tests/buildHtml.test.ts`

- [ ] **Step 1: Escrever testes falhando**

Adicione ao final de `tests/buildHtml.test.ts`:

```ts
describe("BuildOptions — roteamento de template", () => {
  it("template 'minimal' gera HTML com fundo branco (#ffffff)", async () => {
    const html = await buildPostHtml(post, { template: "minimal" });
    expect(html.toLowerCase()).toContain("#ffffff");
  });

  it("template 'bold' gera HTML com font-weight 900", async () => {
    const html = await buildPostHtml(post, { template: "bold" });
    expect(html).toContain("900");
  });

  it("template 'gradient' gera HTML com linear-gradient", async () => {
    const html = await buildPostHtml(post, { template: "gradient" });
    expect(html).toContain("linear-gradient");
  });

  it("injeta logoDataUrl no HTML", async () => {
    const html = await buildPostHtml(post, {
      template: "minimal",
      logoDataUrl: "data:image/png;base64,TESTLOGO",
    });
    expect(html).toContain("TESTLOGO");
  });

  it("omite bloco de logo quando logoDataUrl ausente", async () => {
    const html = await buildPostHtml(post, { template: "minimal" });
    expect(html).not.toContain('<img');
  });

  it("injeta customCss no HTML", async () => {
    const html = await buildPostHtml(post, {
      customCss: "body { outline: 8px solid red; }",
    });
    expect(html).toContain("outline: 8px solid red");
  });

  it("lança erro para template inexistente", async () => {
    await expect(
      buildPostHtml(post, { template: "inexistente" as never }),
    ).rejects.toThrow();
  });
});
```

Adicione `BuildOptions` ao import de `buildHtml.js` no topo:

```ts
import {
  buildPostHtml,
  buildCarouselHtml,
  buildCarouselSlideHtml,
  type BuildOptions,
} from "../src/lib/buildHtml.js";
```

- [ ] **Step 2: Rodar e confirmar falha**

```bash
npx vitest run tests/buildHtml.test.ts 2>&1
```

Esperado: falhas por `BuildOptions` inexistente e templates ausentes.

- [ ] **Step 3: Reescrever buildHtml.ts**

Substitua o conteúdo completo de `src/lib/buildHtml.ts`:

```ts
import Handlebars from "handlebars";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import type { PostContent, CarouselContent, Slide, Theme } from "./schemas.js";

Handlebars.registerHelper("eq", (a: unknown, b: unknown) => a === b);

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

export type TemplateName = "basic" | "minimal" | "bold" | "editorial" | "gradient";

export interface BuildOptions {
  template?: TemplateName;
  logoDataUrl?: string;
  bgDataUrl?: string;
  customCss?: string;
  instagramHandle?: string;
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
  });
}

export async function buildCarouselHtml(
  content: CarouselContent,
  opts: BuildOptions = {},
): Promise<string[]> {
  const total = content.slides.length;
  return Promise.all(
    content.slides.map((slide, i) =>
      buildCarouselSlideHtml({ theme: content.theme, slide, index: i + 1, total }, opts),
    ),
  );
}
```

- [ ] **Step 4: Rodar — espera falhar nos testes de template (ainda sem os .hbs)**

```bash
npx vitest run tests/buildHtml.test.ts 2>&1
```

Esperado: erros de ENOENT para `post-minimal.hbs` etc. Os testes do template "basic" devem continuar passando.

- [ ] **Step 5: Commit parcial**

```bash
git add src/lib/buildHtml.ts tests/buildHtml.test.ts
git commit -m "feat(v2): BuildOptions + partial registration in buildHtml"
```

---

## Task 5: Templates post-minimal.hbs e carousel-minimal.hbs

**Files:**
- Create: `templates/post-minimal.hbs`
- Create: `templates/carousel-minimal.hbs`

- [ ] **Step 1: Criar templates/post-minimal.hbs**

```hbs
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body {
  width: 1080px; height: 1080px;
  background: #ffffff;
  font-family: {{{theme.fontFamily}}};
  color: {{theme.primaryColor}};
  display: flex;
  flex-direction: column;
  padding: 80px 72px 56px;
  position: relative;
  overflow: hidden;
}
.top-line {
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 5px;
  background: {{theme.accentColor}};
}
.logo-block { margin-bottom: 32px; }
.logo { height: 32px; width: auto; object-fit: contain; }
.niche {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: {{theme.accentColor}};
  margin-bottom: 32px;
}
.hook {
  font-size: 48px;
  font-weight: 300;
  line-height: 1.2;
  flex: 1;
  display: flex;
  align-items: center;
}
.body {
  font-size: 20px;
  font-weight: 300;
  line-height: 1.75;
  opacity: 0.72;
  margin-bottom: 36px;
  white-space: pre-line;
}
.cta {
  font-size: 15px;
  font-weight: 700;
  color: {{theme.accentColor}};
  padding-top: 24px;
  border-top: 1px solid;
  border-color: {{theme.primaryColor}}22;
}
.footer {
  position: absolute;
  bottom: 40px; left: 72px; right: 72px;
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  opacity: 0.3;
}
{{{customCss}}}
</style>
</head>
<body>
<div class="top-line"></div>
{{> logo}}
<div class="niche">{{theme.niche}}</div>
<div class="hook">{{hook}}</div>
<div class="body">{{body}}</div>
<div class="cta">{{cta}}</div>
{{> footer}}
</body>
</html>
```

- [ ] **Step 2: Criar templates/carousel-minimal.hbs**

```hbs
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body {
  width: 1080px; height: 1350px;
  background: #ffffff;
  font-family: {{{theme.fontFamily}}};
  color: {{theme.primaryColor}};
  display: flex;
  flex-direction: column;
  padding: 72px;
  position: relative;
  overflow: hidden;
}
.top-line {
  position: absolute;
  top: 0; left: 0; right: 0;
  height: 5px;
  background: {{theme.accentColor}};
}
.logo-block { margin-bottom: 28px; }
.logo { height: 28px; width: auto; object-fit: contain; }
.slide-counter {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: {{theme.accentColor}};
  margin-bottom: 48px;
}
.slide-sep { margin: 0 8px; opacity: 0.5; }
.title {
  font-size: 52px;
  font-weight: 300;
  line-height: 1.15;
  flex: 1;
  display: flex;
  align-items: center;
}
.body {
  font-size: 22px;
  font-weight: 300;
  line-height: 1.7;
  opacity: 0.72;
  margin-bottom: 40px;
  white-space: pre-line;
}
.arrow {
  position: absolute;
  bottom: 56px; right: 72px;
  font-size: 32px;
  color: {{theme.accentColor}};
  opacity: 0.6;
}
.footer {
  position: absolute;
  bottom: 40px; left: 72px; right: 72px;
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  opacity: 0.3;
}
{{{customCss}}}
</style>
</head>
<body>
<div class="top-line"></div>
{{> logo}}
{{> slide-counter}}
<div class="title">{{title}}</div>
<div class="body">{{body}}</div>
{{> footer}}
{{#unless (eq index total)}}<div class="arrow">→</div>{{/unless}}
</body>
</html>
```

- [ ] **Step 3: Rodar testes do minimal**

```bash
npx vitest run tests/buildHtml.test.ts --reporter=verbose 2>&1
```

Esperado: teste "template 'minimal' gera HTML com fundo branco" passando.

- [ ] **Step 4: Commit**

```bash
git add templates/post-minimal.hbs templates/carousel-minimal.hbs
git commit -m "feat(v2): add minimal template (post + carousel)"
```

---

## Task 6: Templates post-bold.hbs e carousel-bold.hbs

**Files:**
- Create: `templates/post-bold.hbs`
- Create: `templates/carousel-bold.hbs`

- [ ] **Step 1: Criar templates/post-bold.hbs**

```hbs
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body {
  width: 1080px; height: 1080px;
  background: {{theme.primaryColor}};
  font-family: {{{theme.fontFamily}}};
  display: flex;
  flex-direction: column;
  padding: 80px 72px;
  position: relative;
  overflow: hidden;
}
.hook {
  font-size: 96px;
  font-weight: 900;
  line-height: 0.92;
  letter-spacing: -0.03em;
  color: #ffffff;
  flex: 1;
  display: flex;
  align-items: flex-end;
  padding-bottom: 40px;
}
.body {
  font-size: 20px;
  font-weight: 400;
  line-height: 1.6;
  color: {{theme.accentColor}};
  margin-bottom: 36px;
  white-space: pre-line;
}
.cta {
  display: inline-block;
  background: {{theme.accentColor}};
  color: {{theme.primaryColor}};
  font-size: 17px;
  font-weight: 800;
  padding: 18px 40px;
  border-radius: 100px;
  margin-bottom: 64px;
}
.logo-block {
  position: absolute;
  bottom: 48px;
  left: 50%;
  transform: translateX(-50%);
}
.logo {
  height: 24px;
  width: auto;
  object-fit: contain;
  filter: brightness(0) invert(1);
  opacity: 0.4;
}
.footer {
  position: absolute;
  bottom: 40px; left: 72px; right: 72px;
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: #ffffff;
  opacity: 0.2;
}
{{{customCss}}}
</style>
</head>
<body>
<div class="hook">{{hook}}</div>
<div class="body">{{body}}</div>
<div class="cta">{{cta}}</div>
{{> logo}}
{{> footer}}
</body>
</html>
```

- [ ] **Step 2: Criar templates/carousel-bold.hbs**

```hbs
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body {
  width: 1080px; height: 1350px;
  background: {{theme.primaryColor}};
  font-family: {{{theme.fontFamily}}};
  display: flex;
  flex-direction: column;
  padding: 72px;
  position: relative;
  overflow: hidden;
}
.slide-counter {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: {{theme.accentColor}};
  margin-bottom: 56px;
}
.slide-sep { margin: 0 8px; opacity: 0.5; }
.title {
  font-size: 72px;
  font-weight: 900;
  line-height: 0.95;
  letter-spacing: -0.02em;
  color: #ffffff;
  flex: 1;
  display: flex;
  align-items: flex-end;
  padding-bottom: 40px;
}
.body {
  font-size: 22px;
  font-weight: 400;
  line-height: 1.6;
  color: {{theme.accentColor}};
  margin-bottom: 40px;
  white-space: pre-line;
}
.arrow {
  position: absolute;
  bottom: 56px; right: 72px;
  font-size: 32px;
  color: {{theme.accentColor}};
  opacity: 0.7;
}
.logo-block {
  position: absolute;
  top: 72px; right: 72px;
}
.logo {
  height: 24px; width: auto;
  object-fit: contain;
  filter: brightness(0) invert(1);
  opacity: 0.4;
}
.footer {
  position: absolute;
  bottom: 40px; left: 72px; right: 160px;
  font-size: 11px;
  color: #ffffff;
  opacity: 0.2;
}
{{{customCss}}}
</style>
</head>
<body>
{{> slide-counter}}
<div class="title">{{title}}</div>
<div class="body">{{body}}</div>
{{> logo}}
{{> footer}}
{{#unless (eq index total)}}<div class="arrow">→</div>{{/unless}}
</body>
</html>
```

- [ ] **Step 3: Rodar testes do bold**

```bash
npx vitest run tests/buildHtml.test.ts --reporter=verbose 2>&1
```

Esperado: teste "template 'bold' gera HTML com font-weight 900" passando.

- [ ] **Step 4: Commit**

```bash
git add templates/post-bold.hbs templates/carousel-bold.hbs
git commit -m "feat(v2): add bold template (post + carousel)"
```

---

## Task 7: Templates post-editorial.hbs e carousel-editorial.hbs

**Files:**
- Create: `templates/post-editorial.hbs`
- Create: `templates/carousel-editorial.hbs`

- [ ] **Step 1: Criar templates/post-editorial.hbs**

```hbs
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body {
  width: 1080px; height: 1080px;
  font-family: {{{theme.fontFamily}}};
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
}
.bg {
  position: absolute;
  inset: 0;
  {{#if bgDataUrl}}
  background: url("{{{bgDataUrl}}}") center/cover no-repeat;
  filter: blur(8px);
  transform: scale(1.05);
  {{else}}
  background: linear-gradient(135deg, {{theme.primaryColor}}, {{theme.accentColor}});
  {{/if}}
}
.overlay {
  position: absolute;
  inset: 0;
  background: rgba(0,0,0,0.58);
}
.content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 72px;
}
.logo-block {
  display: flex;
  justify-content: center;
  margin-bottom: 40px;
}
.logo {
  height: 36px; width: auto;
  object-fit: contain;
  filter: brightness(0) invert(1);
  drop-shadow: 0 2px 8px rgba(0,0,0,0.4);
}
.niche {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: {{theme.accentColor}};
  text-align: center;
  margin-bottom: 40px;
}
.hook {
  font-size: 52px;
  font-weight: 700;
  line-height: 1.15;
  color: #ffffff;
  text-shadow: 0 2px 16px rgba(0,0,0,0.5);
  flex: 1;
  display: flex;
  align-items: center;
}
.body {
  font-size: 21px;
  font-weight: 300;
  line-height: 1.7;
  color: rgba(255,255,255,0.85);
  margin-bottom: 36px;
  white-space: pre-line;
}
.cta {
  font-size: 15px;
  font-weight: 700;
  color: {{theme.accentColor}};
  padding-top: 24px;
  border-top: 1px solid rgba(255,255,255,0.2);
}
.footer {
  margin-top: 40px;
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: rgba(255,255,255,0.35);
}
{{{customCss}}}
</style>
</head>
<body>
<div class="bg"></div>
<div class="overlay"></div>
<div class="content">
  {{> logo}}
  <div class="niche">{{theme.niche}}</div>
  <div class="hook">{{hook}}</div>
  <div class="body">{{body}}</div>
  <div class="cta">{{cta}}</div>
  {{> footer}}
</div>
</body>
</html>
```

- [ ] **Step 2: Criar templates/carousel-editorial.hbs**

```hbs
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body {
  width: 1080px; height: 1350px;
  font-family: {{{theme.fontFamily}}};
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
}
.bg {
  position: absolute;
  inset: 0;
  {{#if bgDataUrl}}
  background: url("{{{bgDataUrl}}}") center/cover no-repeat;
  filter: blur(8px);
  transform: scale(1.05);
  {{else}}
  background: linear-gradient(135deg, {{theme.primaryColor}}, {{theme.accentColor}});
  {{/if}}
}
.overlay {
  position: absolute;
  inset: 0;
  background: rgba(0,0,0,0.62);
}
.content {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 72px;
}
.logo-block {
  display: flex;
  justify-content: center;
  margin-bottom: 32px;
}
.logo {
  height: 28px; width: auto;
  object-fit: contain;
  filter: brightness(0) invert(1);
  opacity: 0.8;
}
.slide-counter {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: {{theme.accentColor}};
  margin-bottom: 48px;
}
.slide-sep { margin: 0 8px; opacity: 0.5; }
.title {
  font-size: 56px;
  font-weight: 700;
  line-height: 1.1;
  color: #ffffff;
  text-shadow: 0 2px 16px rgba(0,0,0,0.5);
  flex: 1;
  display: flex;
  align-items: center;
}
.body {
  font-size: 22px;
  font-weight: 300;
  line-height: 1.7;
  color: rgba(255,255,255,0.82);
  margin-bottom: 40px;
  white-space: pre-line;
}
.arrow {
  position: absolute;
  bottom: 56px; right: 72px;
  font-size: 32px;
  color: {{theme.accentColor}};
  opacity: 0.8;
}
.footer {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: rgba(255,255,255,0.3);
}
{{{customCss}}}
</style>
</head>
<body>
<div class="bg"></div>
<div class="overlay"></div>
<div class="content">
  {{> logo}}
  {{> slide-counter}}
  <div class="title">{{title}}</div>
  <div class="body">{{body}}</div>
  {{> footer}}
</div>
{{#unless (eq index total)}}<div class="arrow" style="position:absolute;bottom:56px;right:72px;font-size:32px;color:{{theme.accentColor}};z-index:2;">→</div>{{/unless}}
</body>
</html>
```

- [ ] **Step 3: Rodar testes do editorial**

```bash
npx vitest run tests/buildHtml.test.ts --reporter=verbose 2>&1
```

Esperado: teste "template 'gradient' gera HTML com linear-gradient" ainda falhando (próximo task). Os demais novos testes do minimal e bold passando.

- [ ] **Step 4: Commit**

```bash
git add templates/post-editorial.hbs templates/carousel-editorial.hbs
git commit -m "feat(v2): add editorial template (post + carousel)"
```

---

## Task 8: Templates post-gradient.hbs e carousel-gradient.hbs

**Files:**
- Create: `templates/post-gradient.hbs`
- Create: `templates/carousel-gradient.hbs`

- [ ] **Step 1: Criar templates/post-gradient.hbs**

```hbs
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body {
  width: 1080px; height: 1080px;
  background: linear-gradient(135deg, {{theme.primaryColor}} 0%, {{theme.accentColor}} 100%);
  font-family: {{{theme.fontFamily}}};
  display: flex;
  flex-direction: column;
  padding: 80px 72px 56px;
  position: relative;
  overflow: hidden;
}
.decor {
  position: absolute;
  bottom: -120px; right: -120px;
  width: 520px; height: 520px;
  border-radius: 50%;
  background: rgba(255,255,255,0.08);
}
.logo-block { margin-bottom: 36px; }
.logo {
  height: 32px; width: auto;
  object-fit: contain;
  filter: brightness(0) invert(1);
  opacity: 0.75;
}
.niche {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: rgba(255,255,255,0.75);
  margin-bottom: 32px;
}
.hook {
  font-size: 52px;
  font-weight: 700;
  line-height: 1.15;
  color: #ffffff;
  text-shadow: 0 2px 12px rgba(0,0,0,0.2);
  flex: 1;
  display: flex;
  align-items: center;
}
.body {
  font-size: 20px;
  font-weight: 300;
  line-height: 1.75;
  color: rgba(255,255,255,0.85);
  margin-bottom: 36px;
  white-space: pre-line;
}
.cta {
  font-size: 15px;
  font-weight: 700;
  color: #ffffff;
  padding-top: 24px;
  border-top: 1px solid rgba(255,255,255,0.25);
}
.footer {
  position: absolute;
  bottom: 40px; left: 72px; right: 72px;
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: rgba(255,255,255,0.35);
}
{{{customCss}}}
</style>
</head>
<body>
<div class="decor"></div>
{{> logo}}
<div class="niche">{{theme.niche}}</div>
<div class="hook">{{hook}}</div>
<div class="body">{{body}}</div>
<div class="cta">{{cta}}</div>
{{> footer}}
</body>
</html>
```

- [ ] **Step 2: Criar templates/carousel-gradient.hbs**

```hbs
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body {
  width: 1080px; height: 1350px;
  background: linear-gradient(135deg, {{theme.primaryColor}} 0%, {{theme.accentColor}} 100%);
  font-family: {{{theme.fontFamily}}};
  display: flex;
  flex-direction: column;
  padding: 72px;
  position: relative;
  overflow: hidden;
}
.decor {
  position: absolute;
  bottom: -160px; right: -160px;
  width: 600px; height: 600px;
  border-radius: 50%;
  background: rgba(255,255,255,0.07);
}
.logo-block { margin-bottom: 32px; }
.logo {
  height: 28px; width: auto;
  object-fit: contain;
  filter: brightness(0) invert(1);
  opacity: 0.7;
}
.slide-counter {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: rgba(255,255,255,0.7);
  margin-bottom: 48px;
}
.slide-sep { margin: 0 8px; opacity: 0.5; }
.title {
  font-size: 60px;
  font-weight: 700;
  line-height: 1.1;
  color: #ffffff;
  text-shadow: 0 2px 12px rgba(0,0,0,0.2);
  flex: 1;
  display: flex;
  align-items: center;
}
.body {
  font-size: 22px;
  font-weight: 300;
  line-height: 1.7;
  color: rgba(255,255,255,0.85);
  margin-bottom: 40px;
  white-space: pre-line;
}
.arrow {
  position: absolute;
  bottom: 56px; right: 72px;
  font-size: 32px;
  color: rgba(255,255,255,0.6);
}
.footer {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: rgba(255,255,255,0.35);
}
{{{customCss}}}
</style>
</head>
<body>
<div class="decor"></div>
{{> logo}}
{{> slide-counter}}
<div class="title">{{title}}</div>
<div class="body">{{body}}</div>
{{> footer}}
{{#unless (eq index total)}}<div class="arrow">→</div>{{/unless}}
</body>
</html>
```

- [ ] **Step 3: Rodar todos os testes de buildHtml**

```bash
npx vitest run tests/buildHtml.test.ts --reporter=verbose 2>&1
```

Esperado: todos os testes passando, incluindo "template 'gradient' gera HTML com linear-gradient".

- [ ] **Step 4: Commit**

```bash
git add templates/post-gradient.hbs templates/carousel-gradient.hbs
git commit -m "feat(v2): add gradient template (post + carousel)"
```

---

## Task 9: Atualizar exportPost.ts + index.ts

**Files:**
- Modify: `src/lib/exportPost.ts`
- Modify: `src/lib/index.ts`

- [ ] **Step 1: Ler exportPost.ts atual e atualizar assinaturas**

Leia `src/lib/exportPost.ts`. Adicione `BuildOptions` como terceiro parâmetro opcional:

```ts
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  POST_VIEWPORT,
  CAROUSEL_VIEWPORT,
  type PostContent,
  type CarouselContent,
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
): Promise<CarouselExport> {
  await ensureDir(outDir);
  const htmls = await buildCarouselHtml(content, opts);
  const slides: Array<{ png: string; html: string }> = [];

  for (let i = 0; i < htmls.length; i++) {
    const html = htmls[i]!;
    const png = await renderPng(html, CAROUSEL_VIEWPORT);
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
```

- [ ] **Step 2: Atualizar src/lib/index.ts**

Leia `src/lib/index.ts`. Adicione as exportações novas:

```ts
export { loadConfig } from "./loadConfig.js";
export { resolveAssets, type ResolvedAssets } from "./resolveAssets.js";
export type { BuildOptions, TemplateName } from "./buildHtml.js";
```

(Mantenha todas as exportações existentes; apenas adicione as linhas acima.)

- [ ] **Step 3: Build para verificar TypeScript**

```bash
npm run build 2>&1
```

Esperado: zero erros.

- [ ] **Step 4: Commit**

```bash
git add src/lib/exportPost.ts src/lib/index.ts
git commit -m "feat(v2): thread BuildOptions through exportPost/exportCarousel"
```

---

## Task 10: Atualizar cli.ts — flags + wizard

**Files:**
- Modify: `src/cli.ts`

- [ ] **Step 1: Ler src/cli.ts atual**

Leia o arquivo inteiro antes de editar.

- [ ] **Step 2: Adicionar imports**

No topo de `src/cli.ts`, adicione:

```ts
import { resolveAssets } from "./lib/resolveAssets.js";
import type { BuildOptions } from "./lib/buildHtml.js";
import { loadConfig } from "./lib/loadConfig.js";
```

- [ ] **Step 3: Atualizar comando render**

Substitua o action do comando `render` para incluir os novos flags e resolução de assets:

```ts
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
    content: string; out: string;
    template?: string; logo?: string | boolean; bg?: string;
  }) => {
    const content = await readContent(resolve(opts.content));
    const outDir = resolve(opts.out);
    const config = await loadConfig();

    const logoPath = opts.logo === false ? undefined
      : (typeof opts.logo === "string" ? opts.logo : config?.logoPath);
    const bgPath = opts.bg ?? config?.backgroundImagePath;
    const assets = await resolveAssets({ logoPath, bgPath });

    const buildOpts: BuildOptions = {
      template: (opts.template ?? config?.template ?? "basic") as BuildOptions["template"],
      customCss: config?.customCss ?? "",
      instagramHandle: config?.instagramHandle ?? "",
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
        const result = await exportCarousel(content, outDir, buildOpts);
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
```

- [ ] **Step 4: Atualizar comando build-html com os mesmos flags**

Substitua o action do comando `build-html`:

```ts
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
    content: string; out: string;
    template?: string; logo?: string | boolean; bg?: string;
  }) => {
    const content = await readContent(resolve(opts.content));
    const config = await loadConfig();

    const logoPath = opts.logo === false ? undefined
      : (typeof opts.logo === "string" ? opts.logo : config?.logoPath);
    const bgPath = opts.bg ?? config?.backgroundImagePath;
    const assets = await resolveAssets({ logoPath, bgPath });

    const buildOpts: BuildOptions = {
      template: (opts.template ?? config?.template ?? "basic") as BuildOptions["template"],
      customCss: config?.customCss ?? "",
      instagramHandle: config?.instagramHandle ?? "",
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
```

- [ ] **Step 5: Atualizar o wizard init com os novos campos**

Dentro do action do comando `init`, adicione as perguntas para os campos V2 antes do `rl.close()`:

```ts
// Após a pergunta de instagramHandle, adicione:
const templateChoices = ["basic", "minimal", "bold", "editorial", "gradient"];
let template = await ask(rl, "Template padrão (basic/minimal/bold/editorial/gradient)", existing.template ?? "basic");
while (!templateChoices.includes(template)) {
  console.log("  Template inválido. Opções: " + templateChoices.join(", "));
  template = await ask(rl, "Template padrão", "basic");
}
const logoPath = await ask(rl, "Caminho da logo (relativo ao projeto, ex: ./assets/logo.png)", existing.logoPath ?? "");
const backgroundImagePath = await ask(rl, "Imagem de fundo para editorial (ex: ./assets/bg.jpg)", existing.backgroundImagePath ?? "");
const customCss = await ask(rl, "CSS customizado extra (deixe vazio para nenhum)", existing.customCss ?? "");
```

E adicione esses valores ao objeto passado para `BrandConfigSchema.parse({...})`:

```ts
template,
logoPath: logoPath || undefined,
backgroundImagePath: backgroundImagePath || undefined,
customCss,
```

- [ ] **Step 6: Build para verificar TypeScript**

```bash
npm run build 2>&1
```

Esperado: zero erros.

- [ ] **Step 7: Commit**

```bash
git add src/cli.ts
git commit -m "feat(v2): add --template/--logo/--no-logo/--bg flags to CLI + init wizard"
```

---

## Task 11: Testes e2e para gradient e editorial

**Files:**
- Modify: `tests/e2e.test.ts`

- [ ] **Step 1: Ler tests/e2e.test.ts atual**

Leia o arquivo para entender a estrutura dos testes existentes.

- [ ] **Step 2: Adicionar testes e2e**

Adicione ao final de `tests/e2e.test.ts`:

```ts
describe("exportPost — templates V2", () => {
  it("gradient: gera post.png não-zero", async () => {
    const outDir = resolve(TMP_DIR, "gradient-post");
    await exportPost(postFixture, outDir, { template: "gradient" });
    const stat = await fs.stat(resolve(outDir, "post.png"));
    expect(stat.size).toBeGreaterThan(0);
  }, 30_000);

  it("editorial: gera post.png sem bgDataUrl (fallback degradê)", async () => {
    const outDir = resolve(TMP_DIR, "editorial-post");
    await exportPost(postFixture, outDir, { template: "editorial" });
    const stat = await fs.stat(resolve(outDir, "post.png"));
    expect(stat.size).toBeGreaterThan(0);
  }, 30_000);
});

describe("exportCarousel — templates V2", () => {
  it("minimal: gera 3 slides não-zero", async () => {
    const outDir = resolve(TMP_DIR, "minimal-carousel");
    const result = await exportCarousel(carouselFixture, outDir, { template: "minimal" });
    expect(result.slides).toHaveLength(carouselFixture.slides.length);
    for (const slide of result.slides) {
      const stat = await fs.stat(slide.png);
      expect(stat.size).toBeGreaterThan(0);
    }
  }, 60_000);

  it("bold: gera slides não-zero", async () => {
    const outDir = resolve(TMP_DIR, "bold-carousel");
    const result = await exportCarousel(carouselFixture, outDir, { template: "bold" });
    const stat = await fs.stat(result.slides[0]!.png);
    expect(stat.size).toBeGreaterThan(0);
  }, 60_000);
});
```

Certifique-se de que `postFixture` e `carouselFixture` estão importados (já devem estar dos testes existentes). Se o arquivo usa `examples/post-fixture.json` e `examples/carousel-fixture.json`, importe-os da mesma forma.

- [ ] **Step 3: Rodar os testes e2e**

```bash
npx vitest run tests/e2e.test.ts --reporter=verbose 2>&1
```

Esperado: todos os testes passando (podem ser lentos — Playwright renderiza PNGs).

- [ ] **Step 4: Rodar a suite completa**

```bash
npm test 2>&1
```

Esperado: todos os testes verdes.

- [ ] **Step 5: Commit**

```bash
git add tests/e2e.test.ts
git commit -m "test(v2): add e2e tests for gradient, editorial, minimal, bold templates"
```

---

## Task 12: Smoke test manual e push final

- [ ] **Step 1: Render com template bold e logo**

```bash
cd E:\source\source\repos\FeedGenie
npx tsx src/cli.ts render --content examples/post-fixture.json --out output/smoke-bold --template bold
```

Esperado: `output/smoke-bold/post.png` criado sem erros.

- [ ] **Step 2: Render com template gradient**

```bash
npx tsx src/cli.ts render --content examples/post-fixture.json --out output/smoke-gradient --template gradient
```

- [ ] **Step 3: Render editorial sem imagem de fundo (fallback)**

```bash
npx tsx src/cli.ts render --content examples/post-fixture.json --out output/smoke-editorial --template editorial
```

- [ ] **Step 4: Render minimal com customCss inline**

Crie um config temporário e rode:

```bash
npx tsx src/cli.ts render \
  --content examples/post-fixture.json \
  --out output/smoke-minimal \
  --template minimal
```

- [ ] **Step 5: Carrossel com template gradient**

```bash
npx tsx src/cli.ts render --content examples/carousel-fixture.json --out output/smoke-carousel-gradient --template gradient
```

Esperado: 5 slides gerados.

- [ ] **Step 6: Push final**

```bash
git push origin master
```

---

## Checklist de verificação

- [ ] `npm test` — todos os testes verdes (incluindo resolveAssets, buildHtml V2, e2e V2)
- [ ] 4 posts PNG abertos visualmente: minimal (branco), bold (cor chapada, fonte gigante), editorial (bg desfocado ou degradê), gradient (degradê diagonal)
- [ ] 4 carrosséis, 5 slides cada — estilos corretos
- [ ] `npx feedgenie init` — novos campos aparecem no wizard
- [ ] `--no-logo` — logo ausente no PNG mesmo com logoPath no config
- [ ] `customCss: "body { outline: 8px solid red; }"` — borda visível no PNG
