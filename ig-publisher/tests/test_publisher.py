from pathlib import Path

from publisher import InstagrapiPublisher


class LoginRequired(Exception):
    """Local stand-in named exactly like instagrapi's, matched by class name."""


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

    def set_proxy(self, p):
        self.proxy = p

    def load_settings(self, path):
        self.loaded = True

    def dump_settings(self, path):
        self.dumped = True

    def login(self, u, p):
        self.login_calls += 1

    def album_upload(self, paths, caption):
        self.album_args = (list(paths), caption)
        return FakeMedia(pk="900", code="CAR")

    def photo_upload(self, path, caption):
        if self.raise_login_required_times > 0:
            self.raise_login_required_times -= 1
            raise LoginRequired("x")
        self.photo_args = (path, caption)
        return FakeMedia(pk="100", code="PIC")


def make(tmp_path):
    fake = FakeClient()
    pub = InstagrapiPublisher(
        username="u",
        password="p",
        session_path=str(tmp_path / "session.json"),
        proxy="socks5://h:1080",
        client_factory=lambda: fake,
    )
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
