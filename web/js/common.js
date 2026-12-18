import { renderChrome, fmt, COL, svg, text, scale, hBars, clear, hover } from './kit.js';
import { defaults, evaluate } from './model.js';

export const REPO = 'https://github.com/sanh2o/cool-roof-vs-ac-india';
export async function loadData() {
  const d = await (await fetch('data/cities.json')).json();
  d.byId = Object.fromEntries(d.cities.map((c) => [c.id, c]));
  return d;
}
export function chrome(active) {
  renderChrome({
    brandMain: 'Cool Roof vs. AC', brandSub: '· India Heat', repo: REPO,
    tabs: [['index', 'index.html', 'Cities'], ['calc', 'calculator.html', 'Calculator'], ['methods', 'methods.html', 'Methods &amp; sources']],
    active,
    footerHtml: `Independent heat-grid study under <a href="https://sanh2o.github.io/">sanh2o / TeraIndia</a>. ERA5 2020–2024 climate (Open-Meteo, CC BY 4.0). Model in <a href="${REPO}/blob/main/web/js/model.js">model.js</a>. Code MIT, text/data CC BY 4.0.`,
  });
}
export function badge(v) {
  return v === 'solar-canopy-wins' ? ['good', 'solar + cool wins'] : v === 'cool-roof-first' ? ['warn', 'paint first'] : ['info', 'mild climate'];
}
export { fmt, COL, svg, text, scale, hBars, clear, hover, defaults, evaluate };
