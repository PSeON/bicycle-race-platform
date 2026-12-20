from app.services.passwords import hash_password, is_password_correct


def test_password_is_recognised() -> None:
    password_hash = hash_password("secret")

    assert is_password_correct("secret", password_hash)
    assert not is_password_correct("Secret", password_hash)
    assert not is_password_correct("secret", None)


def test_equal_passwords_have_different_hashes() -> None:
    assert hash_password("secret") != hash_password("secret")
