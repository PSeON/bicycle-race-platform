# Python conventions

These are the rules for the backend code. Layers, the code layout and transaction steps are described in [Architecture](./3-architecture.md), including the reasons for [synchronous code](./3-architecture.md#why-synchronous-python). Checked against current tool documentation in December 2026.

**Status: proposed.** The tools are [approved](./4-plan.md#approved-dependencies).

## Tools

| Job                 | Tool   | Rule                                                                                                                             |
| ------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------- |
| Packages            | uv     | `pyproject.toml` is the only configuration file. `uv.lock` is committed, and images install with `uv sync --locked` (OPS-4)      |
| Formatting, linting | Ruff   | Default settings and rules, plus those below. Formatting is never discussed in review                                            |
| Type checking       | ty     | No errors or warnings. It reached 1.0 in December 2026, so check it against the SQLAlchemy models first. Pyright is the fallback |
| Tests               | pytest | Warnings are errors                                                                                                              |

```toml
[project]
requires-python = ">=3.14"

[tool.ruff.lint]
extend-select = ["ANN", "B", "DTZ", "I", "PT", "S", "TID", "UP"]

[tool.ruff.lint.per-file-ignores]
"tests/**" = ["S101"]

[tool.ty.terminal]
error-on-warning = true

[tool.pytest]
strict = true
filterwarnings = ["error"]
```

An ignored rule names the exact code and the reason: `# noqa: S608 - table name is a constant`.

Checks run in the development container. The commands are in the [README](../README.md#develop).

## Language

- **Type every function**, including tests. Use `list[int]`, `X | None`, `type Name = …` and `def first[T](…)`, not the older `typing` forms.
- **No `from __future__ import annotations`.** Python 3.14 already evaluates annotations only when needed.
- **No `if TYPE_CHECKING` imports** for types used in routes, Pydantic models or database models. Those libraries read the annotations at runtime.
- **Avoid `Any` and `cast`.** Where a library forces one, keep it in a single small function.
- **Use `StrEnum` for fixed sets of values**, and `match` with `assert_never` when handling all of them. A new value then fails type checking wherever it is not handled.
- **Use keyword-only arguments** when a call would otherwise contain several values of the same type.
- **Use `pathlib`, f-strings and comprehensions** where they read more clearly than the alternative.

## Names and comments

- Use the words of the [glossary](./2-domain-modelling.md#glossary): `awarded_time`, not `final_time`.
- Functions say what they do (`confirm_results`). Yes/no values read as statements (`is_published`).
- Avoid modules called `utils` or `helpers`. Name them after their content.
- Comments explain why, not what. Rules taken from the UCI regulations cite the article.
- Docstrings are for functions whose behaviour the name and types do not fully explain.

## Domain code

Domain code uses plain data and has no side effects.

```python
from dataclasses import dataclass
from enum import StrEnum

type Seconds = int


class Outcome(StrEnum):
    FINISHED = "finished"
    DID_NOT_START = "did not start"
    ABANDONED = "abandoned"
    OUTSIDE_TIME_LIMIT = "outside time limit"
    DISQUALIFIED = "disqualified"


@dataclass(frozen=True, slots=True, kw_only=True)
class StandingsRow:
    rank: int
    start_number: int
    score: int
    gap: int
    movement: int | None = None
```

- **Data is immutable.** Functions return new values and never change their arguments.
- **Times are whole numbers**, never `float`, so totals are exact.
- **No hidden input.** The current time, random values and settings are passed in as arguments.
- **Sorting uses a complete key**, so the order never depends on the order of the input (INT-2).

## Dates and times

- Moments always have a time zone: `datetime.now(UTC)`, never `datetime.now()` or `utcnow()`.
- Calendar days use `date`, never a moment at midnight.

## Routes

```python
@router.put("/races/{slug}/stages/{number}/results/finish")
def put_finish(
    slug: str,
    number: int,
    body: FinishInput,
    user: CurrentCommissaire,
    sessions: Sessions,
) -> ResultSetOutput:
    with sessions.begin() as session:
        result_set = save_finish(
            session, slug=slug, stage_number=number, finish=body.to_domain(), by=user
        )
        return ResultSetOutput.from_model(result_set)
```

- **Use plain `def`**, not `async def`. Blocking database code inside `async def` would stop every other request.
- **Declare dependencies with `Annotated`** and give them a name: `CurrentCommissaire = Annotated[User, Depends(require_commissaire)]`. The role is then visible in the signature. Use a plain assignment here, because FastAPI has had problems with the `type` statement for dependencies.
- **Declare the return type**, and use `response_model` only when the two must differ. Never return a database model, which could expose private fields (PRV-1).
- **Use separate models for input and output**, and separate ones for public and administration answers.
- **All models share one base class**, which converts names to `camelCase` in JSON and rejects unknown fields with `extra="forbid"`.
- **Put simple limits in the type**, such as `Annotated[int, Field(ge=0, le=99)]` for hundredths. Rules that need other data belong in the domain.
- **Do not turn on Pydantic's strict mode for whole request models.** FastAPI parses JSON before validation, so strict mode would reject dates sent as text. Use `StrictInt` for times and points.

## Transactions

- **The caller opens the transaction, services never commit.** Routes, seed data and the simulation each wrap a service call in `sessions.begin()`. This lets the simulation save a result and mark its step as done together.
- **The transaction ends before the route returns.** Do not commit in a `yield` dependency: by default, its final part runs after the answer is sent, so the user could see "Saved" for a change that failed.
- **No slow work inside a transaction**, such as network calls or password hashing.

## Database access

- Use SQLAlchemy 2 style only: `Mapped[…]`, `mapped_column()` and `select()`, never `session.query()`.
- Set `lazy="raise"` on relationships and load what is needed with `selectinload()`. A forgotten load then fails in tests instead of sending one query per rider.
- Give every constraint a predictable name through a naming convention on `MetaData`, so migrations can refer to it.
- Pass values as parameters. Never build SQL from text.

## Migrations

Every migration must work while the previous release is still running, and after going back to it (OPS-11). [Deployment](./3-deployment.md#migrations) explains why, with an example.

- **Add first, remove later.** Never rename a column or change its type in place. Add a new one, use it, and drop the old one in a later release.
- **New columns are optional or have a fixed default**, because the previous release does not fill them.
- **A migration that removes something names the first release that no longer needs it**, in its description.
- **Set a short `lock_timeout`.** A migration that cannot get its lock then fails and can be repeated, instead of making every visitor wait behind it.
- **Create indexes with `CONCURRENTLY`**, inside Alembic's `autocommit_block()`. If it fails, drop the unfinished index before trying again.
- **Add constraints as `NOT VALID`**, including `NOT NULL`, and validate them in a separate transaction.
- **Copy data in small batches**, each in its own transaction, and make it safe to run again. Copy only once the previous release already writes the new column, otherwise rows are missed.
- **Stored JSON follows the same rules.** The previous release must be able to read what the new one writes.
- **Downgrades are only for development.** Never run them in production.
- Create a migration with `docker compose -f docker-compose.dev.yml run --rm api alembic revision --autogenerate -m "add stage notes"`. A test fails if a model changes without one.
- Read each generated migration before committing it. Never edit one that others have already run.

## Errors and logs

- Services raise their own exceptions, such as `VersionConflict`. One handler turns them, and FastAPI's own validation errors, into the [common error format](./3-architecture.md#errors). Services never raise `HTTPException`.
- Catch only exceptions you can handle. A bare `except`, or one that hides the error, is not allowed.
- Use the standard `logging` module with one logger per module. Log an error once, where it is handled, with the race and stage but no request body, password or cookie (OPS-5).
- Settings come from environment variables, are read once at startup and fail immediately if missing.

## Tests

What to test is listed in [Architecture](./3-architecture.md#testing).

- Name a test after the rule it proves: `test_abandoned_rider_leaves_all_classifications`.
- Use `parametrize` for several cases of one rule, and small builder functions for test data.
- Check results, not which internal functions were called. Use a real database instead of mocks.
- Each test prepares its own data and can run alone or in any order.
- Fix a bug by first writing a test that fails because of it.
