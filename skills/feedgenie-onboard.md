---
name: feedgenie-onboard
description: Use quando o usuário quiser configurar ou atualizar os dados padrão da marca no FeedGenie (nome, nicho, cores, tom, hashtags, público, handle do Instagram). Executa o wizard interativo `npx feedgenie init` que grava feedgenie.config.json no projeto.
---

# FeedGenie — Onboarding de Marca

Este skill configura os dados padrão da marca para que você não precise repetir nicho, cores e tom em cada pedido de post.

## Quando usar

- Usuário menciona "configurar marca", "onboarding", "setar dados padrão", "mudar cores padrão", "atualizar perfil da página".
- Primeiro uso do FeedGenie no projeto (nenhum `feedgenie.config.json` existe ainda).

## Passo a passo

### 1. Verificar pré-requisitos

```bash
node --version          # >= 20
npm install             # se node_modules/ não existir
```

### 2. Executar o wizard

```bash
npx feedgenie init
```

O wizard pergunta (pressione Enter para manter o valor atual):

| Campo | Exemplo |
|---|---|
| Nome da marca | Doceria da Ana |
| Nicho | confeitaria |
| Tom padrão | educativo |
| Cor principal (hex) | #7C2D12 |
| Cor destaque (hex) | #F59E0B |
| Família tipográfica | Inter, system-ui, sans-serif |
| Hashtags padrão | #confeitaria #bolosartesanais |
| Público-alvo | Donas de casa e empreendedoras de confeitaria artesanal |
| Tom de voz / observações | Linguagem calorosa, segunda pessoa, evite jargões técnicos |
| Instagram handle | @doceriadaana |

### 3. Confirmar ao usuário

Após o wizard concluir, informe:

- `feedgenie.config.json` criado/atualizado.
- A partir de agora, todo post/carrossel gerado usará esses dados como padrão.
- Para alterar, basta rodar `npx feedgenie init` novamente.

### 4. Exibir resumo do config

Leia `feedgenie.config.json` e mostre um resumo formatado:

```
Marca:     <brandName>
Nicho:     <niche>
Tom:       <tone>
Cores:     <primaryColor> / <accentColor>
Hashtags:  <defaultHashtags>
Handle:    <instagramHandle>
```

## Cores sugeridas por nicho

Se o usuário não souber as cores, sugira:

| Nicho | primaryColor | accentColor |
|---|---|---|
| Alimentos / Confeitaria | `#7C2D12` | `#F59E0B` |
| Tech / SaaS | `#1E1B4B` | `#FACC15` |
| Serviços / B2B | `#0F172A` | `#22D3EE` |
| Saúde / Bem-estar | `#064E3B` | `#A7F3D0` |
| Beleza / Moda | `#831843` | `#FCA5A5` |
