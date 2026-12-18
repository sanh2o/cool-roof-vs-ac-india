import { chrome, loadData, fmt, COL, hBars, badge, defaults, evaluate } from './common.js';
chrome('index');
const data = await loadData(), P0 = defaults();
const rows = data.cities.map((c) => ({ c, r: evaluate(c, P0) }));

hBars(document.getElementById('payback-chart'), rows.map(({ c, r }) => [
  c.name, r.coolPaybackYr, r.coolPaybackYr < 1.2 ? COL.sage : r.coolPaybackYr < 2.5 ? COL.ochre : COL.terra,
  `<b>${c.name}</b><br>Cool-roof CapEx ₹${fmt.n(r.coolCapexRs)} · Saves ₹${fmt.n(r.coolSaveRsYr)}/yr (${fmt.n(r.coolPaybackYr, 2)} yr)`,
]), { W: 540, left: 105, unit: (v) => `${fmt.n(v, 2)} yr` });

hBars(document.getElementById('trop-chart'), rows.map(({ c }) => [
  c.name, c.trop_nights_yr, c.trop_nights_yr > 100 ? COL.terra : c.trop_nights_yr > 40 ? COL.ochre : COL.teal,
  `<b>${c.name}</b><br>${c.trop_nights_yr} tropical nights/yr (00:00–05:00 >= 26°C) · 99th-pct wet-bulb ${c.tw_p99_c}°C`,
]), { W: 540, left: 105, unit: (v) => `${v} nights/yr` });

const host = document.getElementById('cards');
for (const { c, r } of rows) {
  const [cls, word] = badge(r.verdict);
  const el = document.createElement('article'); el.className = 'card cor';
  el.innerHTML = `<div><span class="chip ${cls}">${word}</span><h3 style="margin-top:8px">${c.name}, ${c.state}</h3>
    <div class="where">95th Tmax ${c.tmax_p95_c}°C · 99th Tw ${c.tw_p99_c}°C · ₹${c.tariff_rs}/kWh</div></div>
    <div class="stats">
      <div class="stat"><b>−${fmt.n(r.peakDropCoolC, 1)}°C</b><span>roof temp drop</span></div>
      <div class="stat"><b>${fmt.n(r.coolPaybackYr, 1)} yr</b><span>cool-roof payback</span></div>
      <div class="stat"><b>${fmt.n(r.pvPaybackYr, 1)} yr</b><span>${fmt.n(r.pvKwp, 1)} kWp PV payback</span></div>
    </div>
    <div><a class="btn ghost" href="calculator.html?c=${c.id}">Tune roof &amp; AC →</a></div>`;
  host.appendChild(el);
}

document.getElementById('findings').innerHTML = [
  ['1. White roof paint pays back in months', 'Across hot high-tariff cities (Nagpur, Pune, Delhi, Mumbai), ₹110/m² high-SRI coating pays back in 0.5–1.2 years purely on avoided top-floor AC electricity.'],
  ['2. Elevated solar canopies do double duty', 'Covering 75% of a 90 m² roof with elevated PV cuts direct slab heat while generating 8,000–12,000 kWh/yr—paying back in ~2.5–4 years across all 12 cities.'],
  ['3. Coastal tropical nights demand AC, not just paint', 'Chennai (173 tropical nights/yr) and Kolkata (141) stay >= 26°C at 2 AM with 28°C+ wet-bulb—roof paint lowers daytime heat, while daytime solar powers high-COP AC.'],
].map(([t, b]) => `<div class="card"><h3>${t}</h3><p class="small" style="color:var(--ink2)">${b}</p></div>`).join('');
