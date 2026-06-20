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
app.state.token = None
app.state.publisher = None


def _init_state():
    """Lazily wire token + publisher from env (skipped in tests that preset them)."""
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


class PublishReq(BaseModel):
    images: list[str]
    caption: str = ""
    hashtags: list[str] = []
    kind: str = "post"


def _decode_images(images: list[str]) -> list[Path]:
    """base64 PNG/JPEG -> temp JPEG files (instagrapi requires JPEG)."""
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
