// Canonical 1D concrete roof thermal load, white cool-roof albedo, solar-panel shading & AC COP model.

export const PARAMS = {
  roof_area_m2:     [90,   30,   300,  10,   'm²',     'bldg',   'Top-floor roof area',            'ours',    'Typical Indian flat/top-floor RCC apartment roof'],
  slab_u_w_m2k:     [2.8,  1.2,  4.2,  0.2,  'W/m²K',  'sourced','RCC roof thermal U-value',       'sourced', 'Uninsulated 150 mm RCC slab (~2.8–3.3 W/m²K)'],
  bare_alpha:       [0.72, 0.55, 0.85, 0.02, '—',      'sourced','Bare concrete solar absorptance', 'sourced', 'Weathered grey/bitumen roof absorbs ~72% of sunlight'],
  cool_alpha:       [0.22, 0.12, 0.40, 0.02, '—',      'sourced','White cool-roof absorptance',    'sourced', 'High-SRI elastomeric white paint (aged albedo ~0.78)'],
  pv_shade_frac:    [0.75, 0.30, 0.90, 0.05, 'share',  'ours',   'Elevated solar roof coverage',   'ours',    'Fraction of roof shaded by elevated PV canopy'],
  ac_eer_cop:       [3.4,  2.4,  5.2,  0.1,  'COP',    'sourced','Inverter AC seasonal COP',       'sourced', 'ISEER ~3.4 (3-star) vs. ~5.0 (5-star inverter)'],
  setpoint_c:       [26.0, 22.0, 29.0, 0.5,  '°C',     'ours',   'Indoor cooling setpoint',        'ours',    'BEE recommended 24–26 °C indoor comfort setpoint'],
  cool_cost_m2:     [110,  50,   250,  10,   '₹/m²',   'sourced','Cool-roof coating cost',         'sourced', 'Material + labour for high-SRI white roof paint'],
  pv_kwp_cost_rs:   [48000,32000,70000,2000, '₹/kWp',  'sourced','Rooftop solar cost (incl. struct)','sourced','Elevated steel canopy PV system cost per kWp'],
  recoat_yr:        [5,    3,    8,    1,    'yr',     'sourced','Cool-roof recoating interval',   'sourced', 'Dust/monsoon weathering repaint cycle'],
  tariff_mult:      [1.0,  0.6,  1.6,  0.05, '×',      'ours',   'DISCOM slab tariff multiplier',  'ours',    'Sensitivity around city domestic upper-slab rate'],
};

export function defaults() {
  const o = {};
  for (const [k, v] of Object.entries(PARAMS)) o[k] = v[0];
  return o;
}

export function evaluate(city, p = defaults()) {
  // Effective outdoor-to-indoor sol-air heat gain over hot hours (hours > setpoint)
  // Sol-air delta = alpha * GHI_W / h_ext (h_ext ≈ 18 W/m2K)
  const hExt = 18.0;
  const hotHoursYr = Math.max(100, city.hrs_gt_32_yr * 1.45 * (26 / p.setpoint_c));
  const avgSummerGhi = city.summer_noon_ghi_w_m2 * 0.72; // daylight cooling-window average W/m2

  // Bare roof conductive heat gain per m2 during cooling hours (W/m2)
  const dTair = Math.max(1.0, city.tmax_p95_c - p.setpoint_c);
  const qBareWm2 = p.slab_u_w_m2k * (dTair * 0.55 + (p.bare_alpha * avgSummerGhi) / hExt);
  const qCoolWm2 = p.slab_u_w_m2k * (dTair * 0.55 + (p.cool_alpha * avgSummerGhi) / hExt);
  // Elevated PV canopy intercepts direct sun on pv_shade_frac of roof with ventilated air gap
  const effAlphaPv = p.bare_alpha * (1 - p.pv_shade_frac * 0.85);
  const qPvWm2 = p.slab_u_w_m2k * (dTair * 0.55 + (effAlphaPv * avgSummerGhi) / hExt);

  // Peak indoor slab surface / ceiling temp drop (°C) without AC
  const peakDropCoolC = ((p.bare_alpha - p.cool_alpha) * city.summer_noon_ghi_w_m2 / hExt) * 0.42;
  const peakDropPvC = ((p.bare_alpha - effAlphaPv) * city.summer_noon_ghi_w_m2 / hExt) * 0.42;

  // Annual roof thermal cooling energy (kWh_th/yr) & AC electrical kWh/yr (COP penalized slightly in high Tmax)
  const copDerate = Math.max(2.0, p.ac_eer_cop * (1 - Math.max(0, city.tmax_p95_c - 35) * 0.018));
  const acElecBareKwh = (qBareWm2 * p.roof_area_m2 * hotHoursYr) / 1000 / copDerate;
  const acElecCoolKwh = (qCoolWm2 * p.roof_area_m2 * hotHoursYr) / 1000 / copDerate;
  const acElecPvKwh = (qPvWm2 * p.roof_area_m2 * hotHoursYr) / 1000 / copDerate;

  const coolSavedKwhYr = Math.max(0, acElecBareKwh - acElecCoolKwh);
  const shadeSavedKwhYr = Math.max(0, acElecBareKwh - acElecPvKwh);

  // Elevated rooftop PV generation (1 kWp per 9 m2 shaded)
  const pvKwp = (p.roof_area_m2 * p.pv_shade_frac) / 9.0;
  const pvGenKwhYr = pvKwp * city.mean_ghi_kwh_m2_day * 365 * 0.78;

  const effTariff = city.tariff_rs * p.tariff_mult;
  const coolCapexRs = p.roof_area_m2 * p.cool_cost_m2;
  const coolSaveRsYr = coolSavedKwhYr * effTariff;
  const coolPaybackYr = coolSaveRsYr > 0 ? coolCapexRs / coolSaveRsYr : 99;

  const pvCapexRs = pvKwp * p.pv_kwp_cost_rs;
  // PV covers cooling electricity + 75% self-consumption of remaining generation
  const pvUsefulKwhYr = Math.min(pvGenKwhYr, acElecPvKwh + (pvGenKwhYr - Math.min(pvGenKwhYr, acElecPvKwh)) * 0.75) + shadeSavedKwhYr;
  const pvSaveRsYr = pvUsefulKwhYr * effTariff;
  const pvPaybackYr = pvSaveRsYr > 0 ? pvCapexRs / pvSaveRsYr : 99;

  let verdict = 'cool-roof-first';
  if (pvPaybackYr <= 4.5 && pvSaveRsYr > coolSaveRsYr * 4) verdict = 'solar-canopy-wins';
  else if (coolPaybackYr > 3.0) verdict = 'mild-climate';

  return {
    city, p,
    peakDropCoolC,
    peakDropPvC,
    copDerate,
    acElecBareKwh,
    coolSavedKwhYr,
    coolCapexRs,
    coolSaveRsYr,
    coolPaybackYr,
    pvKwp,
    pvGenKwhYr,
    shadeSavedKwhYr,
    pvCapexRs,
    pvSaveRsYr,
    pvPaybackYr,
    co2CutCoolKg: coolSavedKwhYr * 0.71,
    co2CutPvKg: pvUsefulKwhYr * 0.71,
    verdict,
  };
}
