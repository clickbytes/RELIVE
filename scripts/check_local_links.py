"""Check local Markdown and HTML links without fetching remote resources."""

from pathlib import Path
from urllib.parse import unquote
import re

root = Path(__file__).resolve().parents[1]
files = list(root.rglob("*.md")) + list(root.rglob("*.html"))
pattern = re.compile(r"(?<!!)\[[^]]*\]\(([^)]+)\)|(?:href|src)=[\"']([^\"']+)")
checked = 0
missing = []
for path in files:
    for match in pattern.finditer(path.read_text(encoding="utf-8")):
        target = (match.group(1) or match.group(2)).split("#", 1)[0]
        if not target or re.match(r"^[a-z][a-z0-9+.-]*:|^//", target, re.I):
            continue
        checked += 1
        if not (path.parent / unquote(target)).exists():
            missing.append((path.relative_to(root), target))
print(f"Checked {checked} local links in {len(files)} files; {len(missing)} missing")
for path, target in missing:
    print(f"{path}: {target}")
raise SystemExit(bool(missing))
