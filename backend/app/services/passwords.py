"""Stores passwords as salted scrypt hashes (SEC-3)."""

import hashlib
import secrets
from base64 import b64decode, b64encode

MIN_PASSWORD_LENGTH = 12

# One of the settings recommended by OWASP. They are part of each hash, so they can change later.
_COST = 2**14
_BLOCK_SIZE = 8
_PARALLELISM = 5
_MAX_MEMORY = 64 * 1024 * 1024


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = _scrypt(password, salt, _COST, _BLOCK_SIZE, _PARALLELISM)
    return "$".join(
        [
            "scrypt",
            str(_COST),
            str(_BLOCK_SIZE),
            str(_PARALLELISM),
            b64encode(salt).decode(),
            b64encode(digest).decode(),
        ]
    )


def is_password_correct(password: str, password_hash: str | None) -> bool:
    """Compare a password with a hash.

    Without a hash, the same work is done for nothing. An unknown username then takes as long as
    a wrong password, so the time does not reveal which usernames exist.
    """
    _, cost, block_size, parallelism, salt, digest = (
        password_hash or _UNUSED_HASH
    ).split("$")
    actual = _scrypt(
        password, b64decode(salt), int(cost), int(block_size), int(parallelism)
    )
    is_equal = secrets.compare_digest(actual, b64decode(digest))
    return is_equal and password_hash is not None


def _scrypt(
    password: str, salt: bytes, cost: int, block_size: int, parallelism: int
) -> bytes:
    return hashlib.scrypt(
        password.encode(),
        salt=salt,
        n=cost,
        r=block_size,
        p=parallelism,
        maxmem=_MAX_MEMORY,
    )


_UNUSED_HASH = hash_password(secrets.token_urlsafe())
