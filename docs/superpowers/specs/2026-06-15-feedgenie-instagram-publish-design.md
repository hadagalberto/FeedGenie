# FeedGenie -> Instagram Publish (fase 2) - Design

**Data:** 2026-06-15
**Status:** revisar antes do plano
**Mudanca:** decidido usar API **NAO-oficial (instagrapi)** por ora (sem acesso ao FB Developers).
A Graph API oficial fica como alvo de troca futura (adapter) — pre-reqs ja quase prontos
(Page FB `Beaver Tech` id `1076786755527646` ja vinculada ao IG `beavertech.stn`; falta so app+token).

## Objetivo

Publicar os criativos aprovados (post unico ou carrossel) direto no Instagram a partir do
FeedGenie TG bot, via instagrapi, com o publisher desenhado como **adapter trocavel** para a
Graph API oficial depois. Sem auto-publicar: aprova, depois decide publicar.

## Decisoes (2026-06-15)

- **Conta alvo:** `beavertech.stn` (real, direto — risco de ban aceito).
- **Sem 2FA.**
- **API:** instagrapi (Python, privada). Upload de **bytes** -> NAO precisa URL publica / R2.
- **Gatilho:** botao **[Publicar no Instagram]** separado, apos Aprovar.
- **Escopo v1:** feed (imagem unica + carrossel). Sem reels/stories.

## Arquitetura

Novo microservico **`feedgenie-ig-publisher`** (FastAPI + instagrapi), container na rede
`n8n_n8n_net` do VPS (154.38.191.89), porta interna 8000. Python isolado do render service (Node).

```
n8n FeedGenie TG  --(Aprovar)-->  estado guarda images[] (base64) + caption + hashtags
        |
   [Publicar no Instagram]  (botao inline, callback_data "publish")
        |
   HTTP POST http://feedgenie-ig-publisher:8000/publish
        |   body: { images:[b64...], caption, kind }   header: X-Pub-Token
        v
   instagrapi: login (sessao persistida) -> photo_upload (1) | album_upload (>=2)
        |
   { ok, media_id, permalink }  -> Telegram "Publicado: <permalink>"
```

### Componentes

**1. Publisher `feedgenie-ig-publisher` (novo, Python)**
- Pasta: `FeedGenie/ig-publisher/` (FastAPI + instagrapi + uvicorn + Dockerfile proprio).
- `POST /publish` — body `{ images: string[] (b64 png), caption: string, kind: "post"|"carousel" }`,
  header `X-Pub-Token`. Salva PNGs temp; `photo_upload` se 1, `album_upload` se >=2.
  Retorna `{ ok:true, media_id, permalink }`. 400 erro generico; **409** challenge/checkpoint.
- `GET /health` — `{ ok, logged_in }`.
- Interface `Publisher.publish(images, caption, kind)`; impl `InstagrapiPublisher`.
  Futuro `GraphApiPublisher` (env `PUBLISHER_BACKEND=instagrapi|graph`), n8n nao muda.

**2. Login e sessao (anti-checkpoint — CRITICO)**
- Envs: `IG_USERNAME`, `IG_PASSWORD`, `X_PUB_TOKEN`, opcional `IG_PROXY`.
- **Sessao persistida** em volume `/data/session.json`: `cl.load_settings()` no boot;
  `cl.dump_settings()` apos 1o login. Re-login so se a sessao morrer (re-login repetido = maior gatilho de ban).
- `cl.delay_range = [2, 5]`. Device/UA estaveis (vem da sessao).
- **Exit IP = SOCKS5 residencial do usuario (definido).** `IG_PROXY=socks5://[user:pass@]host:port`
  -> `cl.set_proxy(IG_PROXY)`. Todo o trafego do IG sai pela rede de casa, nao pelo datacenter.
  Requisito: o SOCKS5 precisa ser **alcancavel pelo VPS** (host:port publico, ou VPS entra na mesma VPN).
  Manter o mesmo exit (nao alternar IP). Deps: instagrapi ja traz suporte socks (PySocks).

**3. n8n - ramo "Publicar" no FeedGenie TG (`be9oigZm4qu6PJ9Y`)**
- Garantir que o estado (static data) retem `images`(b64)+`caption`+`hashtags` ate publicar.
- Mensagem de aprovacao ganha 3o botao inline **[Publicar no Instagram]** (callback `publish`).
- "Contexto"/"Roteador" reconhecem rota `publish` -> HTTP POST no publisher.
- `caption_final = caption + "\n\n" + hashtags.map(h => "#"+h).join(" ")`.
- on 200 -> Telegram com permalink; on 409 -> "Instagram pediu verificacao, abra o app e confirme";
  on 400 -> erro curto.
- Idempotencia: apos sucesso marca `published=true` no estado; botao nao reenvia.

### Seguranca / segredos
- `IG_USERNAME`/`IG_PASSWORD`/`X_PUB_TOKEN`/`IG_PROXY` SO em `agentes-n8n/credentials.md` (gitignored)
  e nas envs do container. **NUNCA** no repo/commit/codigo.
- `/publish` exige `X-Pub-Token` (so o n8n conhece). Container sem porta publica (rede interna).
- Volume `/data` (sessao) fica no VPS, fora do git.

## Erros / resiliencia
- `ChallengeRequired`/checkpoint -> 409 -> Telegram instrui verificacao manual; **sem retry em loop**.
- `LoginRequired` -> 1 relogin; se falhar -> 409.
- Falha de upload -> 400 com motivo curto.
- Volume baixo (poucos posts/dia) + delays p/ reduzir flag.

## Testes
- Unit (pytest, client instagrapi mockado, sem rede):
  - caption builder (caption + hashtags formatadas).
  - selecao photo_upload vs album_upload por `kind`/len(images).
  - mapeamento de excecao -> codigo HTTP (Challenge->409, LoginRequired->409, outro->400).
- Smoke: `/health` sobe; `/publish` com mock retorna permalink fake.
- Live (manual, 1x): publicar 1 carrossel real na `beavertech.stn`, conferir permalink/post no app.

## Deploy
- `ig-publisher/Dockerfile` (python:3.12-slim + instagrapi + fastapi + uvicorn). Volume `/data`.
  Rede `n8n_n8n_net`. Envs do `credentials.md`. Mesmo padrao do `feedgenie-render`.

## Fora de escopo v1
Reels, stories, agendamento, multi-conta, proxy auto-rotativo. (Agendamento + proxy residencial = fase 3.)

## Fallback/futuro: Graph API oficial (adapter)
Quando voltar acesso ao FB Developers: criar app Meta (Dev mode, dono admin -> sem App Review),
gerar token long-lived (`instagram_basic`,`instagram_content_publish`,`pages_show_list`,`pages_read_engagement`),
pegar `IG_USER_ID` via Page `1076786755527646`. Implementar `GraphApiPublisher` (publica de URL publica ->
reaproveita R2 presigned). Trocar `PUBLISHER_BACKEND=graph`. n8n e o resto do fluxo nao mudam.
