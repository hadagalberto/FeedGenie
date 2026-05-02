---
name: feedgenie-generate-copy
description: Gera o JSON de conteúdo (PostContent ou CarouselContent) que alimenta o renderizador FeedGenie. Use após research-topic ou diretamente quando o usuário já fornecer o ângulo. Produz arquivo ./tmp/content.json validado.
---

# Generate Copy

Objetivo: transformar um ângulo editorial em JSON válido conforme schema FeedGenie.

## Entrada

```
type: "post" | "carousel"
angulo: { headline, insight, por_quê_funciona }
tom: educativo|venda|storytelling|autoridade
nicho: string
audiencia: string?
cores?: { primary: hex, accent: hex }
slides_count?: number       # carrossel; default 5
```

## Schema de saída (resumo — fonte da verdade: src/lib/schemas.ts)

### PostContent (1080x1080)
```json
{
  "type": "post",
  "theme": {
    "primaryColor": "#0F172A",
    "accentColor": "#F59E0B",
    "fontFamily": "Inter, 'Segoe UI', system-ui, sans-serif",
    "tone": "educativo",
    "niche": "salgados"
  },
  "hook": "<= 160 chars",
  "body": "<= 800 chars",
  "cta": "<= 120 chars",
  "caption": "<= 2200 chars",
  "hashtags": ["#tag", "..."]
}
```

### CarouselContent (1080x1350 por slide)
```json
{
  "type": "carousel",
  "theme": { ... mesmo do post ... },
  "slides": [
    { "kind": "hook",     "title": "...", "body": "<= 400 chars" },
    { "kind": "problem",  "title": "...", "body": "..." },
    { "kind": "explain",  "title": "...", "body": "..." },
    { "kind": "solution", "title": "...", "body": "..." },
    { "kind": "cta",      "title": "...", "body": "..." }
  ],
  "caption": "...",
  "hashtags": ["..."]
}
```

## Regras de redação por tom

- **educativo** — verbo no imperativo, números concretos, sem hype. Ex: "3 erros que custam R$ 200/mês".
- **venda** — foco em transformação, urgência leve, CTA direto.
- **storytelling** — primeira pessoa, micro-cena no hook, lição no final.
- **autoridade** — dado/fonte no hook, jargão do nicho, CTA "fale comigo".

## Carrossel — estrutura por slide

| kind | função | extensão |
|---|---|---|
| hook | gancho forte, promete o conteúdo | curto |
| problem | dor específica | médio |
| explain | causa raiz / como funciona | médio |
| solution | passo prático | médio |
| cta | próximo passo | curto |

Não repita texto entre slides. Cada slide deve fazer sentido sozinho mas puxar o próximo.

## Cores default (se não fornecidas)

- alimentos / food → primary `#7C2D12`, accent `#F59E0B`
- tech / SaaS → primary `#1E1B4B`, accent `#FACC15`
- serviços / B2B → primary `#0F172A`, accent `#22D3EE`
- saúde / bem-estar → primary `#064E3B`, accent `#A7F3D0`

## Procedimento

1. Crie diretório `./tmp` se necessário (`mkdir -p tmp`).
2. Escreva o JSON em `./tmp/content.json`.
3. Valide: `npx feedgenie validate --content ./tmp/content.json`.
4. Se inválido, corrija e revalide. Erros típicos:
   - cores em palavra (`"blue"`) — use hex.
   - hashtag com espaço — não permitido.
   - slide.body > 400 chars.

## Saída

Caminho do arquivo + resumo de 3 linhas (hook/headline, tom, nicho).
