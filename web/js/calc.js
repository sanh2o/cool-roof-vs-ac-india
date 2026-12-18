import { chrome, loadData, fmt, COL, clear, hBars, badge, defaults, evaluate } from './common.js';
import { PARAMS } from './model.js';
chrome('calc');
const data = await loadData(), $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search);
const state = { c: data.byId[q.get('c')] ? q.get('c') : 'nagpur', p: defaults() };
for (const k of Object.keys(PARAMS)) if (q.has(k) && isFinite(+q.get(k))) state.p[k] = +q.get(k);

$('c').innerHTML = data.cities.map((c) => `<option value="${c.id}">${c.name} (${c.state})</option>`).join('');
const host = $('params');
for (const [k, [, lo, hi, step, unit, , label, kind, note]] of Object.entries(PARAMS)) {
  const d = document.createElement('div'); d.className = 'ctl';
  d.innerHTML = `<label for="p-${k}">${label} <span class="v" id="pv-${k}"></span></label><input type="range" id="p-${k}" min="${lo}" max="${hi}" step="${step}"><div class="src"><span class="kind ${kind}">${kind}</span> ${note}</div>`;
  host.appendChild(d);
  $('p-' + k).oninput = () => { state.p[k] = +$('p-' + k).value; render(); };
}
$('c').onchange = () => { state.c = $('c').value; render(); };
$('reset').onclick = () => { state.p = defaults(); render(); };

function render() {
  $('c').value = state.c;
  for (const [k, [, , , , unit]] of Object.entries(PARAMS)) {
    $('p-' + k).value = state.p[k];
    $('pv-' + k).textContent = unit === 'share' ? fmt.pct(state.p[k], 0) : `${fmt.n(state.p[k], state.p[k] % 1 ? 2 : 0)} ${unit}`;
  }
  const base = defaults(), u = new URLSearchParams({ c: state.c });
  for (const [k, v] of Object.entries(state.p)) if (v !== base[k]) u.set(k, v);
  history.replaceState(null, '', '?' + u.toString());

  const city = data.byId[state.c], r = evaluate(city, state.p), [cls, word] = badge(r.verdict);
  $('title').textContent = `${city.name}, ${city.state}`;
  $('lede').textContent = `ERA5 2020–2024: ${city.cdd26_yr} CDD26 · 95th Tmax ${city.tmax_p95_c}°C · ${city.trop_nights_yr} tropical nights/yr · ₹${city.tariff_rs}/kWh slab.`;
  const kpis = [
    [`${fmt.n(r.coolPaybackYr, 2)} yr`, `cool-roof payback (₹${fmt.n(r.coolCapexRs)} CapEx)`, 'good'],
    [`−${fmt.n(r.peakDropCoolC, 1)}°C`, 'peak indoor ceiling temp drop (paint)', ''],
    [`${fmt.n(r.coolSavedKwhYr, 0)} kWh/yr`, 'AC electricity saved (white roof)', ''],
    [`${fmt.n(r.pvPaybackYr, 2)} yr`, `${fmt.n(r.pvKwp, 1)} kWp solar canopy payback`, ''],
    [`${fmt.n(r.pvGenKwhYr, 0)} kWh/yr`, 'elevated solar generation', ''],
    [`${fmt.n(r.co2CutPvKg, 0)} kg/yr`, 'CO₂ avoided (solar + shade)', 'good'],
  ];
  $('kpis').innerHTML = kpis.map(([b, s, c]) => `<div class="kpi ${c}"><b>${b}</b><span>${s}</span></div>`).join('') + `<div class="kpi"><b><span class="chip ${cls}">${word}</span></b><span>effective COP ${fmt.n(r.copDerate, 2)}</span></div>`;
  hBars(clear($('bill-chart')), [
    ['Bare RCC Roof AC Load', r.acElecBareKwh, COL.terra, 'Annual roof-driven AC kWh'],
    ['With White Cool Roof', Math.max(0, r.acElecBareKwh - r.coolSavedKwhYr), COL.ochre, 'Remaining roof AC kWh after coating'],
    ['With Elevated Solar Shade', Math.max(0, r.acElecBareKwh - r.shadeSavedKwhYr), COL.teal, 'Remaining roof AC kWh under PV canopy'],
  ], { W: 540, left: 175, unit: (v) => `${fmt.n(v, 0)} kWh/yr` });
  hBars(clear($('save-chart')), [
    ['Cool Roof Bill Savings', r.coolSaveRsYr, COL.ochre, `₹${fmt.n(r.coolCapexRs)} upfront`],
    ['Elevated Solar + Shade Savings', r.pvSaveRsYr, COL.teal, `₹${fmt.n(r.pvCapexRs)} upfront`],
  ], { W: 540, left: 175, unit: (v) => `₹${fmt.n(v, 0)}/yr` });
}
render();
