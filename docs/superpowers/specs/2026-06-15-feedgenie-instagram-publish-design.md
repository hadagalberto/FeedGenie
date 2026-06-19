# FeedGenie -> Instagram Publish (fase 2) - Design

**Data:** 2026-06-15
**Status:** aprovado (aguardando revisao do usuario antes do plano)

## Objetivo

Permitir publicar os criativos gerados pelo FeedGenie TG bot direto no Instagram da Beaver Tech,
via API **oficial** (Instagram Graph API - Content Publishing), a partir de um botao no Telegram.
Sem auto-publicar: o usuario aprova e depois decide publicar.

## Decisoes (do brainstorm)

- **Conta:** Instagram **Business** (hoje sem Page). Pre-requisito: vincular a uma Pagina do Facebook.
- **API:** oficial Graph API (sem risco de ban). App Meta proprio em **Dev mode** com o dono como admin/tester
  -> **NAO precisa App Review** para publicar na propria conta.
- **Gatilho:** botao **[Publicar no Instagram]** separado. `Aprovar` continua so aprovando.
- **Hosting das imagens:** **R2 presigned URL** (TTL ~15min). Sem bucket publico; o link expira sozinho.
- **Escopo v1:** feed **imagem unica** e **carrossel**. Sem reels/stories (FeedGenie nao gera video).

## Arquitetura

```
Telegram [Publicar] 
  -> n8n (FeedGenie TG bot, ramo Publicar)
       -> Render service POST /upload  {images:[base64...]}  -> [presignedUrl...]   (sobe no R2 + presign)
       -> Graph API: cria container(s) -> (carrossel: container pai) -> media_publish
       -> GET permalink
  -> Telegram: "Publicado: <permalink>"
```

### Componentes

**1. Render service (`FeedGenie/src/server.ts`) - novo endpoint `POST /upload`**
- Auth: header `X-Render-Token` (igual ao `/render`).
- Body: `{ images: string[] }` (PNGs base64, ja gerados antes).
- Acao: para cada imagem, `PutObject` no R2 e gera presigned `GetObject` URL (TTL 900s).
- Resposta: `{ urls: string[] }`.
- Lib: `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner` (R2 e S3-compativel).
- Env novas no container: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_TTL=900`.
- Chave do objeto: `ig/{yyyymmdd}/{uuid}-{i}.png` (efemero; opcional lifecycle de limpeza no R2).

**2. n8n - ramo "Publicar" no workflow FeedGenie TG (`be9oigZm4qu6PJ9Y`)**
- Trigger: callback_query `publish` (novo inline button).
- Le do estado (static data) os `images` (base64) + `caption` + `hashtags` do post aprovado.
- HTTP -> Render `/upload` -> recebe `urls`.
- Monta `caption_final = caption + "\n\n" + hashtags.map(h=>"#"+h).join(" ")`.
- Graph API (ver fluxo abaixo).
- Telegram `sendMessage` com o permalink (ou erro claro).

**3. Credencial n8n nova: "Instagram Graph (Beaver)"**
- `IG_USER_ID` (Instagram Business Account ID).
- `IG_ACCESS_TOKEN` (long-lived, ~60 dias).
- Guardada como credencial/Set no n8n. **Nunca** em arquivo versionado.

### Fluxo Graph API (v21.0, base `https://graph.facebook.com/v21.0`)

**Imagem unica:**
1. `POST /{IG_USER_ID}/media`  body: `image_url=<presigned>`, `caption=<caption_final>`, `access_token` -> `{id}` (creation_id).
2. (poll) `GET /{creation_id}?fields=status_code` ate `FINISHED`.
3. `POST /{IG_USER_ID}/media_publish`  body: `creation_id`, `access_token` -> `{id}` (media_id).
4. `GET /{media_id}?fields=permalink`.

**Carrossel (2-10 slides):**
1. Para cada slide: `POST /{IG_USER_ID}/media`  `image_url=<presigned>`, `is_carousel_item=true` -> child id.
2. `POST /{IG_USER_ID}/media`  `media_type=CAROUSEL`, `children=<id1,id2,...>`, `caption=<caption_final>` -> parent creation_id.
3. (poll) `GET /{parent}?fields=status_code` ate `FINISHED`.
4. `POST /{IG_USER_ID}/media_publish`  `creation_id=<parent>`.
5. `GET /{media_id}?fields=permalink`.

### Error handling

- Token expirado/invalido (190 / OAuthException) -> Telegram: "Token do Instagram expirou, precisa renovar" (ver refresh abaixo).
- `status_code != FINISHED` apos N polls (ex.: 10x, 3s) -> aborta, avisa.
- Rate limit (limite 50 posts/24h por conta; 429) -> avisa "limite diario do Instagram atingido".
- Falha no `/upload` (R2) -> avisa, nao chama Graph API.
- Idempotencia: marcar no estado `published=true` apos sucesso; botao Publicar nao reenvia se ja publicado.

### Refresh de token (long-lived ~60 dias)

- `GET /refresh_access_token?grant_type=ig_refresh_token&access_token=<atual>` renova por +60 dias.
- Opcional fase 2.1: cron mensal no n8n que renova e atualiza a credencial.

## Pre-requisitos (lado Meta - usuario executa, guia detalhado)

1. **Vincular IG Business a uma Pagina FB**: app Instagram > Config > vincular pagina (ou criar Pagina nova).
2. **Criar app Meta**: developers.facebook.com > Criar app > tipo Business > adicionar produto "Instagram Graph API".
3. **Permissoes/token**: Graph API Explorer ou fluxo de token; gerar token de pagina e trocar por **long-lived**.
   Permissoes: `instagram_basic`, `instagram_content_publish`, `pages_show_list`, `pages_read_engagement`.
   App em Dev mode + dono como admin -> funciona na propria conta sem App Review.
4. **Pegar IG_USER_ID**: `GET /me/accounts` -> page id -> `GET /{page-id}?fields=instagram_business_account`.

(O guia passo-a-passo com cada request vai junto na entrega do spec, secao "Setup Meta".)

## Testes

- Render `/upload`: teste unit/integra com R2 (sobe 1 PNG, presign, fetch publico retorna 200).
- Graph API: publicar 1 carrossel de teste real na conta (dev). Confere permalink + post visivel.
- n8n: gerar -> aprovar -> publicar ao vivo; confere mensagem com permalink no Telegram.
- Token refresh: chamar refresh, confirmar nova validade.

## Fora de escopo (v1)

- Reels, stories, video.
- Agendamento (data/hora) - fase 2.1 (cron n8n).
- Multi-conta / multi-tenant.
- Edicao/remocao de post publicado.

## Riscos

- Token long-lived expira (60d) -> refresh manual ou cron (mitigado).
- Presigned URL precisa ser alcancavel pela Meta (R2 publico via assinatura - ok).
- Limite 50 posts/24h (suficiente).
