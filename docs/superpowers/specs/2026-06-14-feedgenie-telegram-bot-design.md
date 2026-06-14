# FeedGenie Telegram Bot — Design

Data: 2026-06-14
Status: aprovado (design) — aguardando revisão da spec antes do plano de implementação

## Objetivo

Um assistente no **Telegram**, orquestrado pelo **n8n**, que gera posts/carrosséis no **padrão de marca exato do FeedGenie** (azul, quadrado, logo, template `brand`), com o conteúdo **aterrado na base de conhecimento que já existe** (RAG `erp_kb` do Qdrant, a mesma do agente de suporte). O usuário pede por mensagem livre, recebe as imagens no Telegram e pode **aprovar** ou **recusar passando uma instrução de ajuste** (loop de refino). Sem publicação automática nesta versão.

Exemplo de uso: o dono manda *"crie um carrossel sobre a funcionalidade de NF-e"* → recebe as 6 imagens + legenda no Telegram → clica **Aprovar** ou **Ajustar** (e digita "foca no MEI") → recebe a versão ajustada.

## Decisões (confirmadas)

1. Orquestração no **n8n**; render como **micro-serviço** ao lado do n8n no VPS.
2. Ao **aprovar = só entregar** as imagens (o dono posta manualmente). Publicação automática no Instagram é **fase 2 opcional**.
3. LLM = **Claude API**, via credencial n8n **"Anthropic API (Beaver)"** (`anthropicApi`, id `Ru6LNKBZJPAjzBzg`) — já criada e reutilizável.
4. Tema vem **da mensagem do usuário** (não há geração automática de temas nesta versão).

## Credenciais e IDs (já provisionados no n8n)

- Claude: credencial `anthropicApi` **"Anthropic API (Beaver)"** — id `Ru6LNKBZJPAjzBzg`.
- Telegram: credencial `telegramApi` **"Telegram FeedGenie Bot"** — id `rtEyZhhfAfhxSwwb`.
- Allowlist do dono: `chat_id` **6548056179** (único autorizado por enquanto).
- (Tokens/keys ficam só nas credenciais criptografadas do n8n — nunca no repo/memória.)

## Arquitetura

```
Telegram ──(mensagem/botão)──▶ n8n (Telegram Trigger)
                                  │
                                  ├─▶ Qdrant erp_kb (RAG)  ── contexto do tema
                                  │
                                  ├─▶ Claude (nó Anthropic) ── gera SÓ o conteúdo (slides+legenda+hashtags)
                                  │
                                  ├─▶ Render Service (HTTP) ── aplica a marca + renderiza → PNGs
                                  │        (container Node+Playwright + FeedGenie, no VPS)
                                  │
                                  ├─▶ Postgres (estado pendente por chat — loop de ajuste)
                                  │
                                  └─▶ Telegram ── envia imagens+legenda + botões [Aprovar][Ajustar]
```

## Componentes

### 1. Telegram Bot
- Criado via BotFather; token guardado em credencial do n8n.
- **Allowlist**: só responde a `chat_id`(s) do dono (capturado no `/start` ou configurado). Mensagens de outros chats são ignoradas.

### 2. Workflow n8n
- **Telegram Trigger** recebe `message` e `callback_query` (cliques de botão).
- **Roteador por estado** (ver §Loop de ajuste): decide se a mensagem é um pedido novo, uma instrução de ajuste, ou comando.

### 3. RAG `erp_kb` (já existe — reuso)
- Mesmo Qdrant/embeddings usados pelo agente de suporte (`ZczUGLmkoyXCdPwp`).
- Recupera os trechos relevantes do tema pedido para aterrar a copy (não inventar recursos).

### 4. Claude (nó Anthropic do n8n)
- Gera **apenas o conteúdo**: `{ type, slides:[{kind,title,body}], caption, hashtags }`.
- **Não define cor/template/marca** — isso é responsabilidade do render service, garantindo o "padrão exato".
- System prompt fixa: voz da marca, arco de slides (`hook → problem → explain → solution → cta`), limites de tamanho (title ≤120, body ≤400, 3–10 slides), convenção de checklist (linhas iniciadas por `- ` viram itens com check), e a regra de **usar só o contexto do RAG** (sem inventar funcionalidades/preços).
- **Saída estruturada validada**; se vier JSON inválido, reprompt automático com o erro.

### 5. Render Service (novo — peça-chave)
- O FeedGenie atual embrulhado num endpoint HTTP. Vive na **mesma repo FeedGenie** (`src/server.ts`), empacotado em **Docker** (Node 20 + Playwright Chromium + templates + `logo.png` + `feedgenie.config.json`).
- **Contrato:**
  - `POST /render`
  - Body: `{ "type": "carousel"|"post", "slides": [...], "caption": "...", "hashtags": [...] }`
  - O serviço injeta o `theme`/marca a partir do `feedgenie.config.json` (azul, quadrado, template `brand`, logo) e renderiza com a lib existente (`exportCarousel`/`exportPost`).
  - Resposta: `{ "images": ["<base64 png>", ...], "count": N }`.
  - **Auth**: header `X-Render-Token` (segredo compartilhado só entre n8n e o serviço).
- Roda na rede interna do Docker do VPS; não exposto publicamente.

### 6. Estado (Postgres do n8n)
- Tabela `tg_post_state` (no Postgres que o n8n já usa) keyed por `chat_id`:
  - `content_json` (último conteúdo gerado), `topic`, `status` (`awaiting_decision` | `awaiting_instruction`), `updated_at`.
- Expira em 24h.

## Fluxo de dados

**Geração (pedido novo):**
1. Telegram: "crie um carrossel sobre NF-e".
2. n8n valida allowlist + interpreta tipo (post/carrossel) e tema.
3. n8n consulta `erp_kb` (NF-e) → contexto.
4. n8n → Claude → `content` (slides+legenda+hashtags) [valida; retry se inválido].
5. n8n → Render Service → PNGs.
6. n8n salva estado (`content_json`, `status=awaiting_decision`).
7. n8n → Telegram: álbum de imagens + legenda + botões **[✅ Aprovar] [✏️ Ajustar]**.

**Ajuste (refino):**
1. Usuário clica **Ajustar** → n8n seta `status=awaiting_instruction` e pergunta "o que ajustar?".
2. Próxima mensagem de texto desse chat é tratada como **instrução** (não como pedido novo).
3. n8n → Claude (conteúdo anterior + instrução + contexto RAG) → novo `content` → Render → reenvia.
4. Volta a `awaiting_decision`. Repete até aprovar.

**Aprovação:**
1. Usuário clica **Aprovar** → n8n confirma ("pronto pra postar"), limpa o estado.

## Tratamento de erros
- Claude inválido/timeout → 1 retry; se persistir, mensagem no chat.
- Render falha → mensagem com o motivo (e mantém o estado pra tentar de novo).
- RAG sem resultado → segue com aviso ("achei pouco material sobre X") e pede mais detalhe, em vez de inventar.
- Falha de envio no Telegram → log + retry.

## Segurança
- **Allowlist de `chat_id`** — o bot só atende o dono.
- Tokens (bot, render) em credenciais/env do n8n; chave Anthropic na credencial criptografada.
- Render service só na rede interna + `X-Render-Token`.
- Sem publicação automática nesta versão (menor superfície de risco).

## Fora de escopo (fase 2, opcional)
- Botão **Publicar** que posta no Instagram (InstagramApiSharp / Meta API).
- Agendamento e geração automática de temas.

## Validação / testes
- Render service: `POST /render` com um `content.json` fixo → imagens idênticas ao carrossel já aprovado (mesma marca).
- n8n: disparo "crie um carrossel sobre NF-e" → 6 imagens + legenda; testar o loop de ajuste com uma instrução.
- Allowlist: mensagem de chat não autorizado é ignorada.

## A construir (resumo)
- **Render service** (novo): `src/server.ts` + `Dockerfile` na repo FeedGenie.
- **Workflow n8n** (novo): trigger + RAG + Claude + render + Telegram + estado.
- **Bot do Telegram** (BotFather) + allowlist.
- **Estado** no Postgres do n8n (tabela ou static data).
- Reuso: `feedgenie.config.json`, templates `brand`, `logo.png`, RAG `erp_kb`, credencial Anthropic.
