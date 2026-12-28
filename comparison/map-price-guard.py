"""Map native TBT guard failures to private product identities. No source writes."""
import hashlib
import json
import os
from pathlib import Path
import tempfile

root = Path(os.environ.get("WG_TBT_PRIVATE_DIR", Path.home() / ".codex/private-wg0042")).resolve()
repo = Path(__file__).resolve().parents[1]
if root == repo or repo in root.parents:
    raise SystemExit("Private directory must be outside the repository")
source = (root / "native-guard.json").read_bytes()
guard = json.loads(source)
failures = guard["checks"]["product_price_contract"]["failures"]
rows = []
for failure in failures:
    p = failure["product"]
    if not str(p.get("id", "")).isdigit():
        raise SystemExit("Invalid product identity")
    rows.append({"woo_id": str(p["id"]), "sku": p.get("sku"), "reasons": failure["reasons"]})
result = {"schema": "wg-tbt-guard-exclusions/1", "checked_at": guard["checked_at"],
          "source_sha256": hashlib.sha256(source).hexdigest(), "excluded": rows}
with tempfile.NamedTemporaryFile(mode="w", dir=root, delete=False) as out:
    json.dump(result, out, indent=2)
    temp = out.name
os.replace(temp, root / "comparison-guard-exclusions.json")
print(f"Private guard mapping: {len(rows)} excluded products")
