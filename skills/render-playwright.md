---
name: feedgenie-render-playwright
description: Renderiza PNG(s) finais de um conteúdo FeedGenie usando Playwright headless. Use depois que o JSON estiver validado para produzir as imagens prontas para Instagram (1080x1080 post, 1080x1350 slide).
---

# Render Playwright

Gera os PNGs (e arquivos auxiliares HTML/JSON) prontos para postagem.

## Pré-requisitos

- `./tmp/content.json` validado.
- Chromium instalado: `npx playwright install chromium` (uma vez por máquina).

## Comando

```bash
npx feedgenie render --content ./tmp/content.json --out ./output/<slug>
```

- Post: gera `post.png`, `post.html`, `post.json` no diretório.
- Carrossel: gera `slide-01.png` ... `slide-NN.png`, `slide-NN.html` para cada slide, e um `carousel.json`.

## Tamanhos garantidos

- Post: **1080×1080**
- Slide de carrossel: **1080×1350** (4:5)

Não sobrescreva — se o slug existir, escolha um sufixo (`-v2`, `-final`).

## Falhas comuns

| Sintoma | Causa | Solução |
|---|---|---|
| `Executable doesn't exist` | Chromium não instalado | `npx playwright install chromium` |
| Fonte renderiza mal | `fontFamily` aponta para fonte ausente no SO | use a fallback `"Inter, 'Segoe UI', system-ui, sans-serif"` |
| Texto cortado | hook/title muito longo | reduza no JSON e reexecute |

## Saída

Liste os caminhos absolutos dos PNGs gerados.
