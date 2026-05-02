# FeedGenie — Instruções para Agentes (Codex / OpenAI Agents / outros)

Este arquivo é lido automaticamente pelo Codex CLI e frameworks compatíveis com `AGENTS.md`.

## O que você pode fazer aqui

Você é capaz de gerar **posts e carrosséis de Instagram prontos para publicação** (PNGs 1080px) a partir de um prompt em linguagem natural.

## Pré-requisitos (verifique antes de começar)

```bash
node --version          # precisa ser >= 20
npm install             # se node_modules não existir
npx playwright install chromium   # se nunca foi feito nesta máquina
```

## Configuração de marca (opcional, mas recomendada)

Se `feedgenie.config.json` existir no diretório, leia-o antes de gerar qualquer conteúdo e use seus valores como defaults para `theme.tone`, `theme.niche`, `theme.primaryColor`, `theme.accentColor` e `hashtags`. Os valores explícitos do prompt do usuário sempre têm prioridade.

```bash
cat feedgenie.config.json 2>/dev/null || echo "sem config"
```

Para criar ou atualizar o config interativamente:

```bash
npx feedgenie init
```

## Pipeline completo

Ao receber um pedido de post ou carrossel, siga estas etapas **nesta ordem**:

### 1. Pesquisa (research-topic)

Use WebSearch para buscar 2 queries relevantes em PT-BR:
- `<tema> <nicho> dicas 2026`
- `<nicho> erros comuns gestão`

Sintetize 3–5 ângulos editoriais: `{ headline, insight, por_quê_funciona }`.

### 2. Geração de copy (generate-copy)

Com base no melhor ângulo, produza um JSON conforme o schema abaixo e salve em `./tmp/content.json`.

**Post único:**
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
  "hook": "Até 160 chars — headline de impacto",
  "body": "Até 800 chars — explicação com dor e insight",
  "cta": "Até 120 chars — call to action direto",
  "caption": "Caption completa para Instagram (até 2200 chars)",
  "hashtags": ["#tag1", "#tag2"]
}
```

**Carrossel (3–10 slides):**
```json
{
  "type": "carousel",
  "theme": { "primaryColor": "#1E1B4B", "accentColor": "#FACC15", "fontFamily": "Inter, system-ui, sans-serif", "tone": "autoridade", "niche": "graficas" },
  "slides": [
    { "kind": "hook",     "title": "Título impactante", "body": "Promessa do conteúdo (até 400 chars)" },
    { "kind": "problem",  "title": "O problema",        "body": "Dor específica do nicho" },
    { "kind": "explain",  "title": "Por quê acontece",  "body": "Causa raiz" },
    { "kind": "solution", "title": "A solução",         "body": "Passo prático acionável" },
    { "kind": "cta",      "title": "Próximo passo",     "body": "Convite claro e breve" }
  ],
  "caption": "Caption do carrossel",
  "hashtags": ["#tag1"]
}
```

**Valores válidos:**
- `tone`: `educativo` | `venda` | `storytelling` | `autoridade`
- `slide.kind`: `hook` | `problem` | `explain` | `solution` | `cta`
- Cores: sempre hex (`#RGB` ou `#RRGGBB`) — nunca palavras

### 3. Validação (obrigatória)

```bash
npx feedgenie validate --content ./tmp/content.json
```

Se falhar: corrija o JSON e revalide. Não renderize sem passar na validação.

### 4. Render

```bash
npx feedgenie render --content ./tmp/content.json --out ./output/<slug-do-tema>
```

Use slug kebab-case do tema, máx 40 chars. Ex.: `controle-estoque-salgados`.

### 5. Confirmar e apresentar ao usuário

Liste os arquivos gerados e mostre:
- Caminhos dos PNGs
- Caption (copie do JSON, não reescreva)
- Hashtags (copie do JSON)

## Cores padrão por nicho

Se o usuário não especificar cores:

| Nicho | primaryColor | accentColor |
|---|---|---|
| Alimentos | `#7C2D12` | `#F59E0B` |
| Tech / SaaS | `#1E1B4B` | `#FACC15` |
| Serviços / B2B | `#0F172A` | `#22D3EE` |
| Saúde | `#064E3B` | `#A7F3D0` |

## Falhas comuns e soluções

| Erro | Causa | Solução |
|---|---|---|
| `Executable doesn't exist` | Chromium não instalado | `npx playwright install chromium` |
| Zod validation error em `primaryColor` | Cor em palavra, não hex | Use `#RRGGBB` |
| `slides` validation error | Menos de 3 ou mais de 10 slides | Ajuste a quantidade |
| Texto cortado no PNG | Campo muito longo | Reduza dentro dos limites de char |

## Exemplos de prompt aceitos

```
"crie um post sobre controle financeiro para quem vende salgados"
"carrossel de 5 slides para donos de gráficas sobre erros de gestão, tom profissional"
"post de venda para curso de confeitaria"
"post sobre meditação, cores: fundo #064E3B destaque #A7F3D0"
```
