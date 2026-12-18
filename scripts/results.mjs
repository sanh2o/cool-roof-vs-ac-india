import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { defaults, evaluate } from '../web/js/model.js';

const root = new URL('..', import.meta.url);
const data = JSON.parse(readFileSync(new URL('web/data/cities.json', root)));
const P0 = defaults();
const rows = data.cities.map((c) => {
  const r = evaluate(c, P0);
  return {
    id: c.id, name: c.name, state: c.state, cdd26: c.cdd26_yr, tmax_p95_c: c.tmax_p95_c,
    trop_nights: c.trop_nights_yr, cool_drop_c: r.peakDropCoolC.toFixed(1),
    cool_saved_kwh: Math.round(r.coolSavedKwhYr), cool_payback_yr: r.coolPaybackYr.toFixed(2),
    pv_kwp: r.pvKwp.toFixed(1), pv_gen_kwh: Math.round(r.pvGenKwhYr), pv_payback_yr: r.pvPaybackYr.toFixed(2),
    verdict: r.verdict,
  };
});

mkdirSync(new URL('results/', root), { recursive: true });
const keys = Object.keys(rows[0]);
writeFileSync(new URL('results/results.csv', root), [keys.join(','), ...rows.map((r) => keys.map((k) => r[k]).join(','))].join('\n') + '\n');
let md = `# Reference Results — Cool Roof vs. Solar Shade vs. AC · India\n\n| City | CDD26 | Trop. nights | White-roof ΔT | Cool-roof saved | Cool payback | PV canopy (${rows[0].pv_kwp} kWp) | PV payback | Verdict |\n|---|---|---|---|---|---|---|---|---|\n`;
for (const r of rows) md += `| ${r.name} | ${r.cdd26} | ${r.trop_nights} | −${r.cool_drop_c}°C | ${r.cool_saved_kwh} kWh/yr | ${r.cool_payback_yr} yr | ${r.pv_gen_kwh} kWh/yr | ${r.pv_payback_yr} yr | ${r.verdict} |\n`;
writeFileSync(new URL('results/RESULTS.md', root), md);
console.log(`wrote ${rows.length} rows`);
