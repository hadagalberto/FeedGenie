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
