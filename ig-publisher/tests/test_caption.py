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
