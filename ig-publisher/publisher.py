from __future__ import annotations

from pathlib import Path
from typing import Protocol, Sequence


def build_caption(caption: str, hashtags: Sequence[str]) -> str:
    """caption + hashtags -> 'caption\\n\\n#a #b'. Strips leading '#', ignores blanks."""
    tags = " ".join("#" + h.strip().lstrip("#") for h in hashtags if h and h.strip())
    caption = (caption or "").strip()
    if not tags:
        return caption
    return f"{caption}\n\n{tags}" if caption else tags


def select_upload(kind: str, n_images: int) -> str:
    """'photo' for single image, 'album' for carousel (>=2). Raises on invalid counts."""
    if n_images < 1:
        raise ValueError("no images")
    if kind == "carousel" or n_images > 1:
        if n_images < 2:
            raise ValueError("carousel needs >= 2 images")
        return "album"
    return "photo"


class Publisher(Protocol):
    def publish(self, image_paths: list[Path], caption: str, kind: str) -> dict: ...


class InstagrapiPublisher:
    """Publishes to Instagram via the unofficial private API (instagrapi).

    Session is persisted to disk so re-login (the main checkpoint trigger) is rare.
    Egress is forced through a SOCKS5 proxy when ``proxy`` is set. The instagrapi
    Client is injectable via ``client_factory`` so tests run without the network.
    """

    def __init__(self, username, password, session_path, proxy=None, client_factory=None):
        if client_factory is None:
            from instagrapi import Client  # lazy: only needed at runtime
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
