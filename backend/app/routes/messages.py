"""The base of all messages the API receives and sends."""

from decimal import Decimal
from typing import Annotated

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    PlainSerializer,
    StrictInt,
    StringConstraints,
)
from pydantic.alias_generators import to_camel

from app.services.passwords import MIN_PASSWORD_LENGTH

# Text written by a user. PostgreSQL cannot store the NUL character.
Text = Annotated[
    str,
    StringConstraints(strip_whitespace=True, max_length=500, pattern=r"^[^\x00]*$"),
]

Name = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, min_length=1, max_length=100, pattern=r"^[^\x00]*$"
    ),
]
# Three letters, as in cycling results: "FRA", "NED", "SUI".
CountryCode = Annotated[str, StringConstraints(pattern=r"^[A-Z]{3}$")]
# As typed. It is stored in lower case.
Username = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=3,
        max_length=50,
        pattern=r"^[A-Za-z0-9._-]+$",
    ),
]
# Long, but without rules about its characters, as OWASP recommends.
Password = Annotated[
    str, StringConstraints(min_length=MIN_PASSWORD_LENGTH, max_length=200)
]
# The id of a row, within what the database can hold.
Id = Annotated[StrictInt, Field(ge=1, le=2_147_483_647)]
Kilometres = Annotated[
    Decimal,
    Field(ge=0, le=1000, decimal_places=1),
    PlainSerializer(float, return_type=float, when_used="json"),
]
# Points or seconds by place.
Awards = Annotated[
    list[Annotated[StrictInt, Field(ge=0, le=1000)]], Field(max_length=50)
]


class Message(BaseModel):
    """Uses camelCase names in JSON and rejects unknown fields."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="forbid",
        from_attributes=True,
    )


def require_value[T](value: T | None) -> T:
    """Reject null in a partial change, where leaving the field out means "keep it"."""
    if value is None:
        message = "This cannot be empty"
        raise ValueError(message)
    return value
