"""Check the backend code. Runs in the development container, see the README.

python check.py          check everything
python check.py --fix    format the code and fix what can be fixed
"""

import subprocess
import sys

CHECKS = [
    ["ruff", "format", "--check"],
    ["ruff", "check"],
    ["ty", "check"],
    ["pytest"],
]
FIXES = [
    ["ruff", "check", "--fix"],
    ["ruff", "format"],
]


def main() -> int:
    commands = FIXES if "--fix" in sys.argv[1:] else CHECKS
    failed: list[str] = []
    for command in commands:
        name = " ".join(command)
        print(f"\n> {name}", flush=True)
        result = subprocess.run(command, check=False)  # noqa: S603 - commands are fixed above
        if result.returncode != 0:
            failed.append(name)

    print(f"\nFailed: {', '.join(failed)}" if failed else "\nDone, no problems left.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
