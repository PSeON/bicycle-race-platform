"""Run every check of the project: python3 tools/check.py"""

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

CHECKS = [
    ("backend", ["uv", "run", "--locked", "ruff", "format", "--check"]),
    ("backend", ["uv", "run", "--locked", "ruff", "check"]),
    ("backend", ["uv", "run", "--locked", "ty", "check"]),
    ("backend", ["uv", "run", "--locked", "pytest"]),
    ("frontend", ["npm", "run", "format:check"]),
    ("frontend", ["npm", "run", "lint"]),
    ("frontend", ["npm", "run", "test"]),
    ("frontend", ["npm", "run", "typecheck"]),
    ("frontend/fan", ["npm", "run", "build"]),
    ("frontend/admin", ["npm", "run", "build"]),
]


def main() -> int:
    failed = []
    for folder, command in CHECKS:
        name = f"{folder}: {' '.join(command)}"
        print(f"\n=== {name}", flush=True)
        if subprocess.run(command, cwd=ROOT / folder, check=False).returncode != 0:
            failed.append(name)

    print("\nAll checks passed." if not failed else "\nFailed:\n  " + "\n  ".join(failed))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
