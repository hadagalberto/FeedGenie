# FeedGenie -> Instagram Publish (instagrapi) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar post unico ou carrossel no Instagram (`beavertech.stn`) a partir do FeedGenie TG bot, via microservico Python (FastAPI + instagrapi), egress por SOCKS5 residencial.

**Architecture:** Novo servico `FeedGenie/ig-publisher/` (FastAPI). `POST /publish` recebe imagens base64 + caption + hashtags, converte PNG->JPEG, e usa instagrapi (`photo_upload`/`album_upload`) com sessao persistida e proxy SOCKS5. Publisher atras de interface trocavel (instagrapi agora, Graph API depois). n8n ganha botao [Publicar no Instagram] que chama o servico.

**Tech Stack:** Python 3.12, FastAPI, uvicorn, instagrapi, Pillow, pytest, Docker. Spec: `docs/superpowers/specs/2026-06-15-feedgenie-instagram-publish-design.md`.

**Seguranca:** segredos (IG_USERNAME/IG_PASSWORD/X_PUB_TOKEN/IG_PROXY) SO em env / `agentes-n8n/credentials.md` (gitignored). NUNCA no repo. Tarefas 6-7 sao CHECKPOINT (precisam segredo/VPS/n8n).

---

### Task 0: Branch + scaffold

**Files:**
- Create: `ig-publisher/requirements.txt`
- Create: `ig-publisher/pytest.ini`
- Create: `ig-publisher/__init__.py`, `ig-publisher/tests/__init__.py`

- [ ] **Step 1: Branch a partir da atual**

Run: `git -C E:/source/source/repos/FeedGenie checkout -b feat/ig-publisher`
Expected: `Switched to a new branch 'feat/ig-publisher'`

- [ ] **Step 2: requirements.txt**

```
fastapi==0.115.6
uvicorn==0.34.0
instagrapi==2.1.2
Pillow==11.0.0
pydantic==2.10.4
pytest==8.3.4
httpx==0.28.1
```

- [ ] **Step 3: pytest.ini**

```ini
[pytest]
testpaths = tests
pythonpath = .
```

- [ ] **Step 4: __init__.py vazios**

`ig-publisher/__init__.py` e `ig-publisher/tests/__init__.py` (arquivos vazios).

- [ ] **Step 5: Commit**

```bash
git add ig-publisher/
git commit -m "chore(ig-publisher): scaffold service (#fase2)"
```

---

### Task 1: build_caption (TDD)

**Files:**
- Create: `ig-publisher/publisher.py`
- Test: `ig-publisher/tests/test_caption.py`

- [ ] **Step 1: Failing test**

```python
# ig-publisher/tests/test_caption.py
from publisher import build_caption

def test_caption_with_hashtags():
    assert build_caption("Ola mundo", ["erp", "gestao"]) == "Ola mundo\n\n#erp #gestao"

def test_caption_strips_leading_hash():
    assert build_caption("x", ["#erp", "gestao"]) == "x\n\n#erp #gestao"

def test_caption_no_hashtags():
    assert build_caption("so texto", []) == "so texto"

def test_caption_empty_caption_only_tags():
    assert build_caption("", ["erp"]) == "#erp"

def test_caption_ignores_blank_tags():
    assert build_caption("x", ["erp", "  ", ""]) == "x\n\n#erp"
```

- [ ] **Step 2: Run -> fail**

Run: `cd ig-publisher && python -m pytest tests/test_caption.py -v`
Expected: FAIL (ImportError: cannot import name 'build_caption').

- [ ] **Step 3: Implement**

```python
# ig-publisher/publisher.py
from __future__ import annotations
from typing import Sequence


def build_caption(caption: str, hashtags: Sequence[str]) -> str:
    tags = " ".join("#" + h.strip().lstrip("#") for h in hashtags if h and h.strip())
    caption = (caption or "").strip()
    if not tags:
        return caption
    return f"{caption}\n\n{tags}" if caption else tags
```

- [ ] **Step 4: Run -> pass**

Run: `cd ig-publisher && python -m pytest tests/test_caption.py -v`
Expected: 5 passed.

- [ ] **Step 5: Commit**

```bash
git add ig-publisher/publisher.py ig-publisher/tests/test_caption.py
git commit -m "feat(ig-publisher): build_caption"
```

---

### Task 2: select_upload (TDD)

**Files:**
- Modify: `ig-publisher/publisher.py`
- Test: `ig-publisher/tests/test_select.py`

- [ ] **Step 1: Failing test**

```python
# ig-publisher/tests/test_select.py
import pytest
from publisher import select_upload

def test_single_image_post():
    assert select_upload("post", 1) == "photo"

def test_multi_image_is_album():
    assert select_upload("post", 3) == "album"

def test_carousel_kind_two_images():
    assert select_upload("carousel", 2) == "album"

def test_carousel_kind_one_image_errors():
    with pytest.raises(ValueError):
        select_upload("carousel", 1)

def test_zero_images_errors():
    with pytest.raises(ValueError):
        select_upload("post", 0)
```

- [ ] **Step 2: Run -> fail**

Run: `cd ig-publisher && python -m pytest tests/test_select.py -v`
Expected: FAIL (ImportError: cannot import name 'select_upload').

- [ ] **Step 3: Implement (append to publisher.py)**

```python
def select_upload(kind: str, n_images: int) -> str:
    if n_images < 1:
        raise ValueError("no images")
    if kind == "carousel" or n_images > 1:
        if n_images < 2:
            raise ValueError("carousel needs >= 2 images")
        return "album"
    return "photo"
```

- [ ] **Step 4: Run -> pass**

Run: `cd ig-publisher && python -m pytest tests/test_select.py -v`
Expected: 5 passed.

- [ ] **Step 5: Commit**

```bash
git add ig-publisher/publisher.py ig-publisher/tests/test_select.py
git commit -m "feat(ig-publisher): select_upload"
```

---

### Task 3: InstagrapiPublisher (TDD, client injetado)

**Files:**
- Modify: `ig-publisher/publisher.py`
- Test: `ig-publisher/tests/test_publisher.py`

**Contexto:** o cliente instagrapi e injetado via `client_factory` para testar sem rede. `ensure_login` carrega a sessao se existir, faz login, e salva a sessao. `publish` escolhe photo/album e, em `LoginRequired`, faz 1 relogin e tenta de novo.

- [ ] **Step 1: Failing test**

```python
# ig-publisher/tests/test_publisher.py
from pathlib import Path
import pytest
from publisher import InstagrapiPublisher


class FakeMedia:
    def __init__(self, pk="123", code="ABC"):
        self.pk = pk
        self.code = code


class FakeClient:
    def __init__(self):
        self.delay_range = None
        self.proxy = None
        self.loaded = False
        self.dumped = False
        self.login_calls = 0
        self.album_args = None
        self.photo_args = None
        self.raise_login_required_times = 0
    def set_proxy(self, p): self.proxy = p
    def load_settings(self, path): self.loaded = True
    def dump_settings(self, path): self.dumped = True
    def login(self, u, p): self.login_calls += 1
    def album_upload(self, paths, caption):
        self.album_args = (list(paths), caption)
        return FakeMedia(pk="900", code="CAR")
    def photo_upload(self, path, caption):
        if self.raise_login_required_times > 0:
            self.raise_login_required_times -= 1
            from instagrapi.exceptions import LoginRequired
            raise LoginRequired("x")
        self.photo_args = (path, caption)
        return FakeMedia(pk="100", code="PIC")


def make(tmp_path, **kw):
    fake = FakeClient()
    pub = InstagrapiPublisher(
        username="u", password="p",
        session_path=str(tmp_path / "session.json"),
        proxy="socks5://h:1080", client_factory=lambda: fake, **kw)
    return pub, fake


def test_sets_proxy_and_delay(tmp_path):
    pub, fake = make(tmp_path)
    assert fake.proxy == "socks5://h:1080"
    assert fake.delay_range == [2, 5]

def test_publish_photo_returns_permalink(tmp_path):
    pub, fake = make(tmp_path)
    res = pub.publish([Path("a.jpg")], "cap", "post")
    assert fake.login_calls == 1
    assert fake.dumped is True
    assert res["permalink"] == "https://www.instagram.com/p/PIC/"
    assert res["media_id"] == "100"

def test_publish_album(tmp_path):
    pub, fake = make(tmp_path)
    res = pub.publish([Path("a.jpg"), Path("b.jpg")], "cap", "carousel")
    assert res["permalink"] == "https://www.instagram.com/p/CAR/"
    assert fake.album_args[1] == "cap"

def test_login_only_once_across_two_publishes(tmp_path):
    pub, fake = make(tmp_path)
    pub.publish([Path("a.jpg")], "c", "post")
    pub.publish([Path("a.jpg")], "c", "post")
    assert fake.login_calls == 1

def test_login_required_triggers_one_relogin(tmp_path):
    pub, fake = make(tmp_path)
    fake.raise_login_required_times = 1
    res = pub.publish([Path("a.jpg")], "c", "post")
    assert fake.login_calls == 2  # login inicial + 1 relogin
    assert res["media_id"] == "100"
```

- [ ] **Step 2: Run -> fail**

Run: `cd ig-publisher && python -m pytest tests/test_publisher.py -v`
Expected: FAIL (AttributeError/ImportError: InstagrapiPublisher sem publish).

- [ ] **Step 3: Implement (append to publisher.py)**

```python
from pathlib import Path
from typing import Protocol


class Publisher(Protocol):
    def publish(self, image_paths: list[Path], caption: str, kind: str) -> dict: ...


class InstagrapiPublisher:
    def __init__(self, username, password, session_path, proxy=None, client_factory=None):
        if client_factory is None:
            from instagrapi import Client
            client_factory = Client
        self._username = username
        self._password = password
        self._session_path = Path(session_path)
        self._proxy = proxy
        self._cl = client_factory()
        self._cl.delay_range = [2, 5]
        if proxy:
            self._cl.set_proxy(proxy)
        self._logged = False

    def ensure_login(self):
        if self._logged:
            return
        if self._session_path.exists():
            self._cl.load_settings(str(self._session_path))
        self._cl.login(self._username, self._password)
        self._session_path.parent.mkdir(parents=True, exist_ok=True)
        self._cl.dump_settings(str(self._session_path))
        self._logged = True

    def _do_publish(self, image_paths, caption, kind):
        mode = select_upload(kind, len(image_paths))
        if mode == "album":
            media = self._cl.album_upload(image_paths, caption)
        else:
            media = self._cl.photo_upload(image_paths[0], caption)
        code = getattr(media, "code", None)
        return {
            "media_id": str(getattr(media, "pk", "")),
            "permalink": f"https://www.instagram.com/p/{code}/" if code else None,
        }

    def publish(self, image_paths, caption, kind):
        self.ensure_login()
        try:
            return self._do_publish(image_paths, caption, kind)
        except Exception as e:
            if type(e).__name__ == "LoginRequired":
                self._logged = False
                self.ensure_login()
                return self._do_publish(image_paths, caption, kind)
            raise
```

- [ ] **Step 4: Run -> pass**

Run: `cd ig-publisher && python -m pytest tests/test_publisher.py -v`
Expected: 5 passed.

- [ ] **Step 5: Commit**

```bash
git add ig-publisher/publisher.py ig-publisher/tests/test_publisher.py
git commit -m "feat(ig-publisher): InstagrapiPublisher with session + relogin"
```

---

### Task 4: FastAPI app (TDD)

**Files:**
- Create: `ig-publisher/app.py`
- Test: `ig-publisher/tests/test_app.py`

**Contexto:** `/publish` valida `X-Pub-Token`, decodifica base64 -> JPEG (PIL), monta caption, chama o publisher e mapeia excecao -> HTTP (Challenge/LoginRequired -> 409; outro -> 400). O publisher e injetavel via `app.state.publisher` para teste.

- [ ] **Step 1: Failing test**

```python
# ig-publisher/tests/test_app.py
import base64, io
from PIL import Image
from fastapi.testclient import TestClient
import app as appmod


def png_b64():
    buf = io.BytesIO()
    Image.new("RGB", (10, 10), "blue").save(buf, "PNG")
    return base64.b64encode(buf.getvalue()).decode()


class FakePublisher:
    def __init__(self, exc=None):
        self.exc = exc
        self.calls = []
    def publish(self, image_paths, caption, kind):
        self.calls.append((len(image_paths), caption, kind))
        if self.exc:
            raise self.exc
        return {"media_id": "1", "permalink": "https://www.instagram.com/p/X/"}


def client(pub, token="secret"):
    appmod.app.state.publisher = pub
    appmod.app.state.token = token
    return TestClient(appmod.app)


def test_health():
    c = client(FakePublisher())
    r = c.get("/health")
    assert r.status_code == 200 and r.json()["ok"] is True

def test_publish_ok():
    pub = FakePublisher()
    c = client(pub)
    r = c.post("/publish", headers={"X-Pub-Token": "secret"},
               json={"images": [png_b64()], "caption": "oi", "hashtags": ["erp"], "kind": "post"})
    assert r.status_code == 200
    assert r.json()["permalink"] == "https://www.instagram.com/p/X/"
    assert pub.calls[0][1] == "oi\n\n#erp"  # caption montada

def test_publish_bad_token():
    c = client(FakePublisher())
    r = c.post("/publish", headers={"X-Pub-Token": "wrong"},
               json={"images": [png_b64()], "kind": "post"})
    assert r.status_code == 401

def test_publish_no_images():
    c = client(FakePublisher())
    r = c.post("/publish", headers={"X-Pub-Token": "secret"}, json={"images": [], "kind": "post"})
    assert r.status_code == 400

def test_publish_challenge_409():
    from instagrapi.exceptions import ChallengeRequired
    c = client(FakePublisher(exc=ChallengeRequired("x")))
    r = c.post("/publish", headers={"X-Pub-Token": "secret"},
               json={"images": [png_b64()], "kind": "post"})
    assert r.status_code == 409

def test_publish_generic_400():
    c = client(FakePublisher(exc=RuntimeError("boom")))
    r = c.post("/publish", headers={"X-Pub-Token": "secret"},
               json={"images": [png_b64()], "kind": "post"})
    assert r.status_code == 400
```

- [ ] **Step 2: Run -> fail**

Run: `cd ig-publisher && python -m pytest tests/test_app.py -v`
Expected: FAIL (ModuleNotFoundError: app).

- [ ] **Step 3: Implement**

```python
# ig-publisher/app.py
from __future__ import annotations
import base64
import io
import os
import tempfile
import uuid
from pathlib import Path

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel
from PIL import Image

from publisher import InstagrapiPublisher, build_caption

app = FastAPI(title="feedgenie-ig-publisher")


def _init_state():
    if getattr(app.state, "token", None) is None:
        app.state.token = os.environ.get("X_PUB_TOKEN", "")
    if getattr(app.state, "publisher", None) is None:
        u = os.environ.get("IG_USERNAME")
        if u:
            app.state.publisher = InstagrapiPublisher(
                username=u,
                password=os.environ["IG_PASSWORD"],
                session_path=os.environ.get("SESSION_PATH", "/data/session.json"),
                proxy=os.environ.get("IG_PROXY") or None,
            )


app.state.token = None
app.state.publisher = None


class PublishReq(BaseModel):
    images: list[str]
    caption: str = ""
    hashtags: list[str] = []
    kind: str = "post"


def _decode_images(images: list[str]) -> list[Path]:
    out = []
    tmp = Path(tempfile.gettempdir())
    for i, b64 in enumerate(images):
        raw = base64.b64decode(b64)
        img = Image.open(io.BytesIO(raw)).convert("RGB")
        p = tmp / f"igpub-{uuid.uuid4().hex}-{i}.jpg"
        img.save(p, "JPEG", quality=92)
        out.append(p)
    return out


def _map_error(e: Exception) -> HTTPException:
    name = type(e).__name__
    if name in ("ChallengeRequired", "LoginRequired"):
        return HTTPException(status_code=409, detail=name)
    return HTTPException(status_code=400, detail=f"publish_failed: {e}")


@app.get("/health")
def health():
    pub = getattr(app.state, "publisher", None)
    return {"ok": True, "logged_in": bool(pub and getattr(pub, "_logged", False))}


@app.post("/publish")
def publish(req: PublishReq, x_pub_token: str = Header(default="")):
    _init_state()
    if not app.state.token or x_pub_token != app.state.token:
        raise HTTPException(status_code=401, detail="bad token")
    if not req.images:
        raise HTTPException(status_code=400, detail="no images")
    if app.state.publisher is None:
        raise HTTPException(status_code=503, detail="publisher not configured")
    paths = _decode_images(req.images)
    caption = build_caption(req.caption, req.hashtags)
    try:
        res = app.state.publisher.publish(paths, caption, req.kind)
    except Exception as e:
        raise _map_error(e)
    finally:
        for p in paths:
            p.unlink(missing_ok=True)
    return {"ok": True, **res}
```

- [ ] **Step 4: Run -> pass**

Run: `cd ig-publisher && python -m pytest tests/test_app.py -v`
Expected: 7 passed.

- [ ] **Step 5: Run full suite**

Run: `cd ig-publisher && python -m pytest -v`
Expected: all green (22 tests).

- [ ] **Step 6: Commit**

```bash
git add ig-publisher/app.py ig-publisher/tests/test_app.py
git commit -m "feat(ig-publisher): FastAPI /publish + /health"
```

---

### Task 5: Dockerfile

**Files:**
- Create: `ig-publisher/Dockerfile`
- Create: `ig-publisher/.dockerignore`

- [ ] **Step 1: Dockerfile**

```dockerfile
FROM python:3.12-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN mkdir -p /data
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s CMD curl -fsS http://localhost:8000/health || exit 1
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]
```

- [ ] **Step 2: .dockerignore**

```
tests/
__pycache__/
*.pyc
.pytest_cache/
```

- [ ] **Step 3: Build local (smoke)**

Run: `cd ig-publisher && docker build -t feedgenie-ig-publisher:dev .`
Expected: build OK (sem erro de pip).

- [ ] **Step 4: Commit**

```bash
git add ig-publisher/Dockerfile ig-publisher/.dockerignore
git commit -m "feat(ig-publisher): Dockerfile"
```

---

### Task 6: Deploy no VPS  [CHECKPOINT - precisa segredos + acesso VPS]

**Files:** nenhum no repo. Acao no VPS 154.38.191.89 (rede `n8n_n8n_net`).

**Pre:** anotar em `agentes-n8n/credentials.md` (gitignored) os valores reais: `IG_USERNAME=beavertech.stn`, `IG_PASSWORD=<senha>`, `X_PUB_TOKEN=<gerar 32 bytes hex>`, `IG_PROXY=socks5://<host:port[ user:pass]>`.

- [ ] **Step 1: Subir imagem no VPS** (copiar pasta `ig-publisher/` ou build remoto). Build: `docker build -t feedgenie-ig-publisher:1 ig-publisher/`.

- [ ] **Step 2: Run container**

```bash
docker run -d --name feedgenie-ig-publisher --restart unless-stopped \
  --network n8n_n8n_net \
  -v feedgenie_ig_session:/data \
  -e IG_USERNAME=beavertech.stn \
  -e IG_PASSWORD='<senha>' \
  -e X_PUB_TOKEN='<token>' \
  -e IG_PROXY='socks5://<host:port>' \
  -e SESSION_PATH=/data/session.json \
  feedgenie-ig-publisher:1
```

- [ ] **Step 3: Health interno**

Run (de outro container na rede): `curl -fsS http://feedgenie-ig-publisher:8000/health`
Expected: `{"ok":true,"logged_in":false}`.

- [ ] **Step 4: Login warmup** (forca 1 publish de teste OU um endpoint /login se adicionado) — confirmar que a sessao loga via SOCKS5 sem challenge. Se vier 409 challenge: abrir o app IG, confirmar "fui eu", repetir.

- [ ] **Step 5: Registrar no credentials.md** secao "11. IG Publisher" com URL interna `http://feedgenie-ig-publisher:8000`, token, e nota da sessao.

---

### Task 7: Ramo "Publicar" no n8n  [CHECKPOINT - precisa n8n API + teste live]

**Files:** workflow n8n `be9oigZm4qu6PJ9Y` (FeedGenie TG Bot), via API publica (curl + `X-N8N-API-KEY`). Espelhar export limpo em `agentes-n8n/workflows/feedgenie-tg.json` (se versionar).

**Contexto:** gotchas n8n (do agentes-n8n/README): urllib do Python da 403 -> usar curl; PUT `/workflows/{id}` rejeita campos extras em `settings` (enviar subset save*/executionTimeout/timezone/executionOrder); apos PUT, deactivate -> activate p/ re-registrar webhook.

- [ ] **Step 1:** Garantir que o estado por chat (static data) retem `images`(b64) + `caption` + `hashtags` apos a entrega (hoje guarda p/ aprovar/ajustar; confirmar campos presentes).

- [ ] **Step 2:** Na mensagem que ja tem [Aprovar]/[Ajustar], adicionar 3o botao inline `{ text: "Publicar no Instagram", callback_data: "publish" }` (no node HTTP que monta o reply_markup).

- [ ] **Step 3:** No node "Contexto"/"Roteador", adicionar rota `publish` quando `callback_data == "publish"`.

- [ ] **Step 4:** Ramo publish: HTTP Request `POST http://feedgenie-ig-publisher:8000/publish`, header `X-Pub-Token` = token, body `{ images, caption, hashtags, kind }` vindos do estado.

- [ ] **Step 5:** Respostas: on 200 -> Telegram `sendMessage` "Publicado: {permalink}" + marcar estado `published=true` (botao nao reenvia); on 409 -> "Instagram pediu verificacao, abra o app e confirme"; on 400/erro -> "Falha ao publicar: {detail}".

- [ ] **Step 6:** Deactivate -> Activate o workflow (re-registra webhook).

- [ ] **Step 7: Teste live (1x):** Telegram -> "crie um carrossel sobre nfe" -> Aprovar -> [Publicar no Instagram] -> conferir permalink + post real em `beavertech.stn`.

- [ ] **Step 8:** Atualizar memoria (`feedgenie-beaver-brand.md`): fase 2 publish LIVE, publisher id/URL, conta, exit SOCKS5.

---

## Self-Review

**Spec coverage:** publisher service (T1-T4), session+proxy (T3), PNG->JPEG (T4), Dockerfile (T5), deploy/envs (T6), n8n Publicar branch + permalink + idempotencia (T7), adapter interface (T3 `Publisher` Protocol). Erros Challenge/LoginRequired->409, outro->400 (T3+T4). Sem 2FA assumido (login user+pass). OK.

**Gaps conscientes:** GraphApiPublisher = fora de escopo (fallback futuro, spec). Refresh token = N/A (instagrapi). Agendamento = fase 3.

**Placeholder scan:** nenhum TODO/“handle errors” generico; todo passo tem codigo/comando.

**Type consistency:** `build_caption`, `select_upload`, `InstagrapiPublisher.publish(image_paths, caption, kind) -> {media_id, permalink}`, `app.state.publisher/token` consistentes entre T1-T7.
