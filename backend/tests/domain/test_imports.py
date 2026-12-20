import ast
import sys
from pathlib import Path

DOMAIN = Path(__file__).parents[2] / "app" / "domain"


def find_imported_modules(source: str) -> set[str]:
    modules: set[str] = set()
    for node in ast.walk(ast.parse(source)):
        match node:
            case ast.Import(names=names):
                modules |= {alias.name for alias in names}
            case ast.ImportFrom(module=str(module)):
                modules.add(module)
            case _:
                pass
    return modules


def test_domain_uses_only_itself_and_the_standard_library() -> None:
    files = list(DOMAIN.glob("**/*.py"))
    assert files

    foreign = {
        f"{path.name}: {module}"
        for path in files
        for module in find_imported_modules(path.read_text())
        if module.partition(".")[0] not in sys.stdlib_module_names
        and not module.startswith("app.domain")
    }

    assert foreign == set()
