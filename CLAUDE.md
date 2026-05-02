# FeedGenie — Contexto para Claude Code

Este arquivo é carregado automaticamente pelo Claude Code ao abrir este repositório.

## O que é este projeto

**FeedGenie** gera posts e carrosséis de Instagram (PNG prontos para publicar) a partir de prompts em linguagem natural. O pipeline combina:

1. **Skills markdown** — instruem o Claude Code a pesquisar, escrever copy e chamar a CLI
2. **Lib Node.js** — recebe o JSON gerado pelo LLM, renderiza HTML via Handlebars e converte para PNG via Playwright headless

## Comandos essenciais

```bash
npm install                        # instalar dependências
npx playwright install chromium    # instalar browser (uma vez por máquina)
npm test                           # rodar os 20 testes (Vitest)
npm run example:post               # gerar post.png de exemplo
npm run example:carousel           # gerar 5 slides de exemplo
```

## CLI disponível

```bash
npx feedgenie init                 # wizard de onboarding — grava feedgenie.config.json
npx feedgenie validate    --content <arquivo.json>
npx feedgenie build-html  --content <arquivo.json> --out <saída.html ou dir/>
npx feedgenie render      --content <arquivo.json> --out <dir/>
```

## Configuração de marca (feedgenie.config.json)

Arquivo opcional no diretório do projeto. Quando presente, seus valores são usados como **defaults** para tom, nicho, cores e hashtags em todos os posts gerados — evitando repetição a cada pedido.

```bash
npx feedgenie init        # criar / atualizar interativamente
```

Campos: `brandName`, `niche`, `tone`, `primaryColor`, `accentColor`, `fontFamily`, `defaultHashtags`, `audience`, `voiceNotes`, `instagramHandle`.

## Fluxo quando o usuário pede um post

Ao receber um pedido do tipo *"crie um post sobre X"* ou *"carrossel sobre Y"*:

1. Use a skill **feedgenie-orchestrate** (já instalada em `~/.claude/skills/feedgenie/`)
2. A skill guia você por: pesquisa → copy → validação → render → export
3. O JSON intermediário vai para `./tmp/content.json`
4. O output final vai para `./output/<slug>/`

Se as skills **não estiverem instaladas**, rode:

```bash
bash scripts/install-skills.sh       # Linux / macOS
.\scripts\install-skills.ps1         # Windows PowerShell
```

## Estrutura de pastas relevante

```
src/lib/schemas.ts      ← fonte da verdade dos schemas Zod
src/lib/buildHtml.ts    ← Handlebars → HTML
src/lib/renderPng.ts    ← Playwright → PNG
src/lib/exportPost.ts   ← orchestrator de arquivos
src/cli.ts              ← entrypoint da CLI
templates/              ← post-basic.hbs, carousel-slide.hbs
skills/                 ← 6 skills markdown
examples/               ← fixtures JSON para testes manuais
tests/                  ← suite Vitest
output/                 ← saída gerada (gitignored)
```

## Convenções

- JSON de conteúdo: `type: "post"` ou `type: "carousel"` — detectado automaticamente pela CLI
- Cores: sempre hex (`#RGB` ou `#RRGGBB`) — nunca palavras (`"blue"`)
- Slug de saída: kebab-case do tema principal, máx 40 chars
- Sempre valide antes de renderizar: `npx feedgenie validate --content ./tmp/content.json`

## Paletas de cores por nicho (padrão)

| Nicho | Primary | Accent |
|---|---|---|
| Alimentos | `#7C2D12` | `#F59E0B` |
| Tech / SaaS | `#1E1B4B` | `#FACC15` |
| Serviços / B2B | `#0F172A` | `#22D3EE` |
| Saúde | `#064E3B` | `#A7F3D0` |

## Tamanhos de output

- Post único: **1080×1080 px**
- Slide de carrossel: **1080×1350 px** (4:5)
