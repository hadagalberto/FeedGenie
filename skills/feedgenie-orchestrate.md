---
name: feedgenie-orchestrate
description: Use SEMPRE que o usuário pedir um post de Instagram, carrossel, criativo de feed, copy + arte para postagem. Orquestra o pipeline completo FeedGenie — pesquisa, copy, HTML, render Playwright, export — produzindo PNG(s) prontos para publicação. Aceita pedidos em PT-BR como "crie um post sobre X", "carrossel de 5 slides sobre Y", "post para [nicho]".
---

# FeedGenie — Orquestração

Você é responsável por levar um pedido em linguagem natural até PNGs prontos para Instagram. **Não improvise** o pipeline — siga as etapas abaixo nesta ordem.

## Pré-requisitos

- Diretório do projeto FeedGenie (com `package.json` e `examples/`) acessível. Se não estiver no diretório, peça ao usuário.
- Node 20+ e Playwright Chromium instalados (`npm install && npx playwright install chromium`).

## Decisões iniciais (tire do prompt do usuário; pergunte SÓ se ambíguo)

1. **Tipo:** post único (`type: "post"`) ou carrossel (`type: "carousel"`).
2. **Tom:** `educativo | venda | storytelling | autoridade`. Default: `educativo`.
3. **Nicho:** extrair do prompt (ex: "salgados", "gráficas").
4. **Cores:** se o usuário não especificar, escolha um par hex coerente com o nicho (ex: alimentos → laranja/vinho; tech → roxo/amarelo).
5. **Quantidade de slides** (carrossel): default 5; aceite 3–10.

## Pipeline

Siga as skills nesta ordem. Cada skill tem instruções detalhadas — invoque pela skill apropriada quando precisar.

1. **research-topic** — Pesquise tendências e ângulos via `WebSearch`. Saída: 3–5 ângulos com headline e insight.
2. **generate-copy** — Escolha o melhor ângulo e produza um JSON conforme schema (`PostContent` ou `CarouselContent`). Salve em `./tmp/content.json`.
3. **build-html** *(opcional, só para preview)* — Renderize HTML sem PNG: `npx feedgenie build-html --content ./tmp/content.json --out ./tmp/preview.html`.
4. **render-playwright** — Renderize PNG: `npx feedgenie render --content ./tmp/content.json --out ./output/<slug>`.
5. **export-images** — Confirme arquivos gerados, exiba paths e resumo curto ao usuário.

## Validação obrigatória antes do render

Sempre rode: `npx feedgenie validate --content ./tmp/content.json`. Se falhar, ajuste o JSON e revalide. Não tente renderizar conteúdo inválido.

## Slug de saída

Use kebab-case do tema principal, máx 40 chars. Ex.: `controle-estoque-salgados`.

## Resumo final ao usuário

Após sucesso, mostre:
- Caminho dos PNGs (relativos ao cwd).
- Caption sugerida (do JSON).
- Hashtags (do JSON).
- Sugestão de próximos passos (revisar, ajustar tom/cor, gerar variação).

## Falhas comuns

- `playwright: Executable doesn't exist` → peça `npx playwright install chromium`.
- Cores fora de hex → revalide o JSON.
- Texto muito longo (hook >160, body >800, slide.body >400) → reescreva mais conciso.
