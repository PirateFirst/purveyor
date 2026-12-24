"""Generate the local browser translation catalog from the versioned TSV."""
from pathlib import Path
import json

root = Path(__file__).resolve().parents[1]
rows = [line.split("\t") for line in (root / "site-copy.tsv").read_text(encoding="utf-8").splitlines()]
if not rows or any(len(row) != 3 or not all(row) for row in rows):
    raise SystemExit("Every row must have exactly three non-empty fields.")
if len(rows) != len({row[0] for row in rows}):
    raise SystemExit("Duplicate source key.")
catalog = {en: [es, fr] for en, es, fr in rows}
(root / "site-copy.js").write_text(
    "window.PurveyorCopy=Object.freeze(" + json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + ");\n",
    encoding="utf-8",
)
