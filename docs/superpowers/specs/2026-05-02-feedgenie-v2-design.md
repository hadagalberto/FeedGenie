# FeedGenie V2 — Design Spec

**Data:** 2026-05-02  
**Status:** Aprovado  
**Escopo:** Templates múltiplos + logo + CSS customizado

---

## Contexto

O V1 entregou o pipeline completo: pesquisa → copy → validação → render → PNG. O V2 adiciona identidade visual real às imagens geradas: suporte a logo da marca, quatro novos estilos de template (minimal, bold, editorial, gradient) e injeção de CSS customizado.

---

## Arquitetura

### Estrutura de arquivos

```
templates/
├── _partials/
│   ├── logo.hbs             ← bloco de logo (reutilizado por todos os templates)
│   ├── footer.hbs           ← rodapé "feedgenie" + instagram handle
│   └── slide-counter.hbs    ← "NICHO · SLIDE N/M" (somente carrossel)
├── post-basic.hbs           ← existente (template "basic")
├── post-minimal.hbs         ← novo
├── post-bold.hbs            ← novo
├── post-editorial.hbs       ← novo
├── post-gradient.hbs        ← novo
├── carousel-slide.hbs       ← existente (template "basic")
├── carousel-minimal.hbs     ← novo
├── carousel-bold.hbs        ← novo
├── carousel-editorial.hbs   ← novo
└── carousel-gradient.hbs    ← novo

src/lib/
├── schemas.ts               ← BrandConfig ganha 4 campos novos
├── buildHtml.ts             ← aceita BuildOptions (assets já como data URL); exporta BuildOptions
├── resolveAssets.ts         ← novo: converte logoPath/bgPath → base64 data URL
├── loadConfig.ts            ← sem mudança
└── index.ts                 ← exporta BuildOptions e resolveAssets
```

### Fluxo de resolução

```
template:  CLI --template  →  config.template          →  "basic"
logo:      CLI --logo      →  config.logoPath           →  null (sem logo)
           CLI --no-logo   →  suprime logo independente do config
bg:        CLI --bg        →  config.backgroundImagePath →  null (fallback degradê)
customCss: —               →  config.customCss          →  "" (sem CSS extra)
```

Assets (logo, background) são convertidos para **base64 data URL** por um helper `resolveAssets()` chamado pelo CLI e pelo `exportPost` **antes** de invocar `buildHtml`. Dessa forma, `buildHtml` permanece uma função síncrona de transformação de strings — sem I/O. O Playwright nunca acessa o filesystem diretamente.

---

## Schema

### Campos novos em `BrandConfigSchema`

```ts
template: z.enum(["basic", "minimal", "bold", "editorial", "gradient"]).default("basic"),
logoPath: z.string().optional(),
backgroundImagePath: z.string().optional(),
customCss: z.string().default(""),
```

### `BuildOptions` (novo tipo em `buildHtml.ts`)

```ts
interface BuildOptions {
  template?: "basic" | "minimal" | "bold" | "editorial" | "gradient";
  logoDataUrl?: string;   // base64 data URL resolvido antes de chegar aqui
  bgDataUrl?: string;     // base64 data URL resolvido antes de chegar aqui
  customCss?: string;     // injetado no <style> via {{{customCss}}}
}
```

`PostContent` e `CarouselContent` **não mudam** — template é decisão de renderização, não de conteúdo.

---

## Templates

Todos os templates recebem as mesmas variáveis Handlebars: `hook`, `body`, `cta`, `theme.*`, `logoDataUrl`, `bgDataUrl`, `customCss`, `index`, `total` (carrossel).

### `basic` (existente)
Sem mudança. Fundo `primaryColor`, círculo decorativo desfocado, badge de nicho, CTA destacado.

### `minimal`
- Fundo branco (`#FFFFFF`), texto em `primaryColor`
- Linha de `accentColor` (4px) no topo como único elemento decorativo
- Tipografia fina (font-weight 300–400)
- Logo pequena no canto superior esquerdo (se fornecida)
- Sem gradientes, shapes ou sombras

### `bold`
- Fundo chapado em `primaryColor`
- Hook em font-weight 900, tamanho máximo (~80px), cor branca — ocupa ~70% da área
- Body e CTA em texto pequeno, cor `accentColor`
- Tipografia como elemento visual principal — sem imagens ou decoração
- Logo opcional no rodapé, centralizada

### `editorial`
- Background: imagem fornecida pelo usuário com `filter: blur(8px)` ou degradê `primaryColor → accentColor` como fallback
- Overlay `rgba(0,0,0,0.55)` sobre o fundo
- Todo o texto em branco com sombra sutil
- Logo no topo, centralizada, com `drop-shadow` para contraste
- Sensação de capa de revista

### `gradient`
- Fundo em degradê diagonal: `primaryColor` (topo-esquerda) → `accentColor` (baixo-direita)
- Texto branco com sombra sutil
- Shape decorativo semitransparente (círculo, canto inferior direito)
- Logo no canto superior esquerdo

---

## CLI

### Flags novas em `render` e `build-html`

```bash
npx feedgenie render --content post.json --out output/ \
  --template bold \
  --logo ./assets/logo.png \
  --bg ./assets/bg.jpg \
  --no-logo
```

| Flag | Tipo | Descrição |
|---|---|---|
| `--template <name>` | string | Override de template para este render |
| `--logo <path>` | string | Override de logoPath para este render |
| `--no-logo` | boolean | Suprime logo mesmo que config.logoPath esteja definido |
| `--bg <path>` | string | Override de backgroundImagePath para este render |

### `feedgenie init`

O wizard ganha perguntas para os 4 campos novos: `template`, `logoPath`, `backgroundImagePath`, `customCss`.

---

## Partials Handlebars

### `_partials/logo.hbs`
```hbs
{{#if logoDataUrl}}
<div class="logo-block">
  <img src="{{logoDataUrl}}" alt="logo" class="logo" />
</div>
{{/if}}
```

### `_partials/footer.hbs`
```hbs
<footer class="footer">
  <span>feedgenie</span>
  {{#if instagramHandle}}<span>{{instagramHandle}}</span>{{/if}}
</footer>
```

### `_partials/slide-counter.hbs`
```hbs
<div class="slide-counter">
  <span class="niche">{{theme.niche}}</span>
  <span class="sep">·</span>
  <span>SLIDE {{index}}/{{total}}</span>
</div>
```

---

## Testes

### `tests/buildHtml.test.ts` (novos)
- Logo injetada como data URL aparece no HTML gerado
- `--no-logo` suprime `<img>` mesmo com `logoPath` no config
- `customCss` aparece dentro do `<style>`
- Cada um dos 4 templates gera HTML sem erro
- Template inválido lança erro: `"template 'xyz' não existe"`

### `tests/renderPng.test.ts` (novos)
- PNG com logo tem tamanho > 50 KB
- Template `bold` gera PNG 1080×1080

### `tests/e2e.test.ts` (novos)
- `exportPost` com `template: "gradient"` produz `post.png` não-zero
- `exportCarousel` com `template: "editorial"` sem `bgDataUrl` (fallback degradê) produz 5 slides

---

## Verificação manual (checklist de entrega)

1. `npm test` — todos os testes verdes
2. Abrir os 8 PNGs gerados (4 posts + 4 carrosséis) e confirmar estilo correto
3. `npx feedgenie init` — novos campos aparecem no wizard
4. Render com `--no-logo` — logo ausente no PNG
5. `customCss: "body { outline: 8px solid red; }"` — borda visível no PNG

---

## Fora de escopo (V3+)

- Publicação via Instagram API
- Analytics
- Marketplace de templates premium
- Upload de fontes customizadas
