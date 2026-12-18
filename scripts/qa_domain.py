#!/usr/bin/env python3
from __future__ import annotations
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / "web" / "data" / "cities.json").read_text(encoding="utf-8"))
assert len(DATA["cities"]) == 12
for c in DATA["cities"]:
    assert 200 < c["cdd26_yr"] < 2000 and 20 < c["tmax_p95_c"] < 46 and c["tariff_rs"] > 4
print("OK: all 12 Indian cities ERA5 heat & tariff invariants verified")
