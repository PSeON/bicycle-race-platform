"""Write a description of the API, from which the TypeScript types are generated.

Runs in the development container: scripts/api-types.sh
"""

import json
from pathlib import Path

from app.main import create_app

DESCRIPTION_FILE = Path(__file__).parent / "openapi.json"


def describe_api() -> str:
    return json.dumps(create_app().openapi(), indent=2, ensure_ascii=False) + "\n"


if __name__ == "__main__":
    DESCRIPTION_FILE.write_text(describe_api())
