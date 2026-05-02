---
name: feedgenie-build-html
description: Renderiza apenas o HTML (sem PNG) de um conteúdo FeedGenie para preview ou ajuste manual. Use quando quiser inspecionar o markup antes de gerar imagens ou debugar o template.
---

# Build HTML

Renderiza o HTML do conteúdo sem invocar Playwright — útil para preview rápido em navegador.

## Pré-requisitos

- `./tmp/content.json` existe e está validado (rode `npx feedgenie validate` antes).

## Comando

### Post único
```bash
npx feedgenie build-html --content ./tmp/content.json --out ./tmp/preview.html
```

### Carrossel
```bash
npx feedgenie build-html --content ./tmp/content.json --out ./tmp/preview/
```

(Para carrossel, `--out` é diretório; gera `slide-01.html`, `slide-02.html`, ...)

## Verificação

- Abra o(s) HTML em um navegador local; confirme tipografia, contraste e layout.
- Se contraste ruim, edite `theme.primaryColor`/`theme.accentColor` no JSON e refaça.

## Saída

Caminho do arquivo HTML gerado.
