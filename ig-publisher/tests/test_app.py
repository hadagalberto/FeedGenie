import base64
import io

from PIL import Image
from fastapi.testclient import TestClient

import app as appmod


class ChallengeRequired(Exception):
    """Local stand-in named exactly like instagrapi's, matched by class name."""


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
    r = c.post(
        "/publish",
        headers={"X-Pub-Token": "secret"},
        json={"images": [png_b64()], "caption": "oi", "hashtags": ["erp"], "kind": "post"},
    )
    assert r.status_code == 200
    assert r.json()["permalink"] == "https://www.instagram.com/p/X/"
    assert pub.calls[0][1] == "oi\n\n#erp"  # caption montada


def test_publish_bad_token():
    c = client(FakePublisher())
    r = c.post("/publish", headers={"X-Pub-Token": "wrong"}, json={"images": [png_b64()], "kind": "post"})
    assert r.status_code == 401


def test_publish_no_images():
    c = client(FakePublisher())
    r = c.post("/publish", headers={"X-Pub-Token": "secret"}, json={"images": [], "kind": "post"})
    assert r.status_code == 400


def test_publish_challenge_409():
    c = client(FakePublisher(exc=ChallengeRequired("x")))
    r = c.post("/publish", headers={"X-Pub-Token": "secret"}, json={"images": [png_b64()], "kind": "post"})
    assert r.status_code == 409


def test_publish_generic_400():
    c = client(FakePublisher(exc=RuntimeError("boom")))
    r = c.post("/publish", headers={"X-Pub-Token": "secret"}, json={"images": [png_b64()], "kind": "post"})
    assert r.status_code == 400
