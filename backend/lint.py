"""Fix and format the backend code, then check its types.

Runs in the development container, see the README.
"""

import subprocess
import sys

COMMANDS = [
    ["ruff", "check", "--fix"],
    ["ruff", "format"],
    ["ty", "check"],
]


def main() -> int:
    failed: list[str] = []
    for command in COMMANDS:
        name = " ".join(command)
        print(f"\n> {name}", flush=True)
        result = subprocess.run(command, check=False)  # noqa: S603 - commands are fixed above
        if result.returncode != 0:
            failed.append(name)

    print(f"\nFailed: {', '.join(failed)}" if failed else "\nNo problems left.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
