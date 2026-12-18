#!/usr/bin/env python3
"""Build web/data/cities.json for Cool Roof vs. Solar Shade vs. AC · India."""
from __future__ import annotations

import json
import time
import urllib.request
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "raw" / "era5_heat.json"
OUT = ROOT / "web" / "data" / "cities.json"

CITIES = [
    {"id": "nagpur",    "name": "Nagpur",    "state": "Maharashtra",  "lat": 21.1458, "lon": 79.0882, "tariff_rs": 10.5},
    {"id": "delhi",     "name": "Delhi",     "state": "Delhi NCR",    "lat": 28.6139, "lon": 77.2090, "tariff_rs": 8.5},
    {"id": "ahmedabad", "name": "Ahmedabad", "state": "Gujarat",      "lat": 23.0225, "lon": 72.5714, "tariff_rs": 6.8},
    {"id": "jaipur",    "name": "Jaipur",    "state": "Rajasthan",    "lat": 26.9124, "lon": 75.7873, "tariff_rs": 8.2},
    {"id": "lucknow",   "name": "Lucknow",   "state": "Uttar Pradesh","lat": 26.8467, "lon": 80.9462, "tariff_rs": 7.5},
    {"id": "surat",     "name": "Surat",     "state": "Gujarat",      "lat": 21.1702, "lon": 72.8311, "tariff_rs": 6.8},
    {"id": "pune",      "name": "Pune",      "state": "Maharashtra",  "lat": 18.5204, "lon": 73.8567, "tariff_rs": 10.5},
    {"id": "hyderabad", "name": "Hyderabad", "state": "Telangana",    "lat": 17.3850, "lon": 78.4867, "tariff_rs": 9.0},
    {"id": "chennai",   "name": "Chennai",   "state": "Tamil Nadu",   "lat": 13.0827, "lon": 80.2707, "tariff_rs": 7.8},
    {"id": "mumbai",    "name": "Mumbai",    "state": "Maharashtra",  "lat": 19.0760, "lon": 72.8777, "tariff_rs": 9.8},
    {"id": "kolkata",   "name": "Kolkata",   "state": "West Bengal",  "lat": 22.5726, "lon": 88.3639, "tariff_rs": 8.8},
    {"id": "bengaluru", "name": "Bengaluru", "state": "Karnataka",    "lat": 12.9716, "lon": 77.5946, "tariff_rs": 8.2},
]


def fetch_heat(lat: float, lon: float) -> dict:
    url = (
        f"https://archive-api.open-meteo.com/v1/archive?latitude={lat:.4f}&longitude={lon:.4f}"
        f"&start_date=2020-01-01&end_date=2024-12-31"
        f"&hourly=temperature_2m,relative_humidity_2m,shortwave_radiation&timezone=Asia/Kolkata"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "teraindia-heatgrid/1.0"})
    with urllib.request.urlopen(req, timeout=45) as r:
        j = json.loads(r.read().decode("utf-8"))
    t = np.array([x if x is not None else 25.0 for x in j["hourly"]["temperature_2m"]], dtype=float)
    rh = np.array([x if x is not None else 50.0 for x in j["hourly"]["relative_humidity_2m"]], dtype=float)
    ghi = np.array([x if x is not None else 0.0 for x in j["hourly"]["shortwave_radiation"]], dtype=float)
    years = 5.0
    # Cooling Degree Hours base 26 C, hot hours >32 C, tropical nights (hours 0..5 >= 26 C), mean summer afternoon Tmax/GHI
    cdd26_yr = float(np.sum(np.maximum(0.0, t - 26.0)) / 24.0 / years)
    hrs_gt_32_yr = float(np.sum(t >= 32.0) / years)
    hrs_gt_38_yr = float(np.sum(t >= 38.0) / years)
    # Approximate wet-bulb (Stull 2011)
    tw = (
        t * np.arctan(0.151977 * np.sqrt(rh + 8.313659))
        + np.arctan(t + rh) - np.arctan(rh - 1.676331)
        + 0.00391838 * np.power(rh, 1.5) * np.arctan(0.023101 * rh) - 4.686035
    )
    tw_p99 = float(np.percentile(tw, 99))
    tmax_p95 = float(np.percentile(t, 95))
    mean_ghi_day = float(np.mean(ghi) * 24.0 / 1000.0)
    # Summer (Mar-Jun) afternoon GHI W/m2
    months = np.array([int(x[5:7]) for x in j["hourly"]["time"]], dtype=int)
    hrs = np.arange(len(t)) % 24
    summer_noon = (months >= 3) & (months <= 6) & (hrs >= 11) & (hrs <= 15)
    summer_ghi_w = float(np.mean(ghi[summer_noon]))
    trop_nights_yr = float(np.sum((hrs >= 0) & (hrs <= 5) & (t >= 26.0)) / 6.0 / years)
    return {
        "cdd26_yr": round(cdd26_yr, 0),
        "hrs_gt_32_yr": round(hrs_gt_32_yr, 0),
        "hrs_gt_38_yr": round(hrs_gt_38_yr, 0),
        "tmax_p95_c": round(tmax_p95, 1),
        "tw_p99_c": round(tw_p99, 1),
        "trop_nights_yr": round(trop_nights_yr, 0),
        "mean_ghi_kwh_m2_day": round(mean_ghi_day, 2),
        "summer_noon_ghi_w_m2": round(summer_ghi_w, 0),
    }


def main() -> None:
    cache = json.loads(RAW.read_text(encoding="utf-8")) if RAW.is_file() else {}
    out = []
    for c in CITIES:
        cid = c["id"]
        if cid not in cache:
            cache[cid] = fetch_heat(c["lat"], c["lon"])
            time.sleep(0.35)
        out.append({**c, **cache[cid]})
    RAW.write_text(json.dumps(cache, indent=2) + "\n", encoding="utf-8")
    payload = {
        "title": "Cool Roof vs. Solar Shade vs. AC · India",
        "cities": out,
        "sources": [
            {"id": "era5", "label": "ERA5 Reanalysis 2020–2024 via Open-Meteo (CC BY 4.0)", "detail": "Hourly 2 m temperature, relative humidity (Stull wet-bulb), and solar irradiance across 12 Indian cities."},
            {"id": "ecbc", "label": "BEE Eco-Niwas Samhita / Thermal Slab Physics", "detail": "Bare RCC roof solar absorptance (~0.70) vs. high-albedo white cool-roof coating (~0.20) vs. elevated PV shading."},
            {"id": "tariffs", "label": "State DISCOM Domestic Slab Tariffs (2025–2026)", "detail": "Upper domestic slab energy charges (₹6.8–₹10.5/kWh) where marginal afternoon AC consumption lands."},
        ],
    }
    OUT.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    for x in out:
        print(f"{x['id']:10s} cdd26={x['cdd26_yr']:5.0f} tmax95={x['tmax_p95_c']:4.1f}C tw99={x['tw_p99_c']:4.1f}C tropN={x['trop_nights_yr']:3.0f}")


if __name__ == "__main__":
    main()
