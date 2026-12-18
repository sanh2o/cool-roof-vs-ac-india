import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defaults, evaluate } from '../web/js/model.js';

const data = JSON.parse(readFileSync(new URL('../web/data/cities.json', import.meta.url)));

test('cities.json contains 12 Indian cities and 3 sources', () => {
  assert.equal(data.cities.length, 12);
  assert.equal(data.sources.length, 3);
});

test('Nagpur and Ahmedabad have much higher CDD26 than Bengaluru', () => {
  const nag = data.cities.find((c) => c.id === 'nagpur');
  const ahm = data.cities.find((c) => c.id === 'ahmedabad');
  const blr = data.cities.find((c) => c.id === 'bengaluru');
  assert.ok(nag.cdd26_yr > blr.cdd26_yr * 2.5);
  assert.ok(ahm.cdd26_yr > blr.cdd26_yr * 3.0);
});

test('white cool roof reduces indoor peak temperature and AC kWh in every city', () => {
  for (const c of data.cities) {
    const r = evaluate(c, defaults());
    assert.ok(r.peakDropCoolC > 2.0, `${c.id} drop ${r.peakDropCoolC}`);
    assert.ok(r.coolSavedKwhYr > 0);
  }
});

test('cool roof pays back in under 2 years in hot high-tariff Nagpur and Pune', () => {
  const nag = evaluate(data.cities.find((c) => c.id === 'nagpur'), defaults());
  const pun = evaluate(data.cities.find((c) => c.id === 'pune'), defaults());
  assert.ok(nag.coolPaybackYr < 2.0);
  assert.ok(pun.coolPaybackYr < 2.0);
});

test('elevated PV canopy generates > 5000 kWh/yr on 90 m2 roof', () => {
  for (const c of data.cities) {
    const r = evaluate(c, defaults());
    assert.ok(r.pvGenKwhYr > 5000);
  }
});

test('higher AC COP lowers bare roof electricity kWh monotonically', () => {
  const c = data.cities[0];
  const r3 = evaluate(c, { ...defaults(), ac_eer_cop: 2.8 });
  const r5 = evaluate(c, { ...defaults(), ac_eer_cop: 5.0 });
  assert.ok(r5.acElecBareKwh < r3.acElecBareKwh);
});

test('larger roof_area_m2 scales PV capacity and savings linearly', () => {
  const c = data.cities[0];
  const r1 = evaluate(c, { ...defaults(), roof_area_m2: 60 });
  const r2 = evaluate(c, { ...defaults(), roof_area_m2: 120 });
  assert.ok(Math.abs(r2.pvKwp - 2 * r1.pvKwp) < 1e-6);
  assert.ok(Math.abs(r2.coolSavedKwhYr - 2 * r1.coolSavedKwhYr) < 1e-6);
});

test('lower cool_alpha produces larger peak temperature drop', () => {
  const c = data.cities[0];
  const rA = evaluate(c, { ...defaults(), cool_alpha: 0.35 });
  const rB = evaluate(c, { ...defaults(), cool_alpha: 0.15 });
  assert.ok(rB.peakDropCoolC > rA.peakDropCoolC);
});

test('higher tariff_mult cuts payback years inversely', () => {
  const c = data.cities[0];
  const r1 = evaluate(c, { ...defaults(), tariff_mult: 1.0 });
  const r2 = evaluate(c, { ...defaults(), tariff_mult: 1.5 });
  assert.ok(Math.abs(r1.coolPaybackYr - 1.5 * r2.coolPaybackYr) < 1e-6);
});

test('higher slab U-value increases roof heat gain and cool-roof savings', () => {
  const c = data.cities[0];
  const rIns = evaluate(c, { ...defaults(), slab_u_w_m2k: 1.4 });
  const rBare = evaluate(c, { ...defaults(), slab_u_w_m2k: 3.4 });
  assert.ok(rBare.coolSavedKwhYr > rIns.coolSavedKwhYr);
});

test('higher pv_shade_frac increases rooftop shading and PV generation', () => {
  const c = data.cities[0];
  const rLo = evaluate(c, { ...defaults(), pv_shade_frac: 0.35 });
  const rHi = evaluate(c, { ...defaults(), pv_shade_frac: 0.85 });
  assert.ok(rHi.pvGenKwhYr > rLo.pvGenKwhYr);
  assert.ok(rHi.shadeSavedKwhYr > rLo.shadeSavedKwhYr);
});

test('all 12 cities evaluate cleanly with positive CO2 savings', () => {
  for (const c of data.cities) {
    const r = evaluate(c, defaults());
    assert.ok(r.co2CutCoolKg > 0 && r.co2CutPvKg > r.co2CutCoolKg);
  }
});
