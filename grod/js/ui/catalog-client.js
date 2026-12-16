/* Public interface catalog lookups. Simulation and design calculations stay in Cloudflare. */
(function (GRoD, root) {
  'use strict';
  const find = (items, value, fields) => items.find((x) => fields.some((f) => String(x[f] ?? '').toLowerCase() === String(value ?? '').toLowerCase()));
  GRoD.findUnitById = (id) => {
    const norm = String(id || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return GRoD.PUMPING_UNITS.find((u) => [u.id, u.unitKey].some((v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '') === norm)) || GRoD.PUMPING_UNITS[4];
  };
  GRoD.findRodGrade = (id) => find(GRoD.ROD_GRADES, id, ['id', 'gsrodId']) || GRoD.ROD_GRADES[2];
  GRoD.findRodGuide = (v) => find(GRoD.ROD_GUIDE_CATALOG, v, ['id', 'enumName', 'name']) || GRoD.ROD_GUIDE_CATALOG[0];
  GRoD.defaultWeightPerFt = (diameter, isSteel = true, rodTypeId = null) => {
    const d = Number(diameter), g = rodTypeId == null ? null : GRoD.findRodGrade(rodTypeId);
    const data = GRoD.GSROD_HARDCODED_WEIGHTS || {};
    if (g) {
      const gid = g.gsrodId || g.id;
      let table = null;
      if (g.isCorod || gid === 30 || gid === 31 || (gid >= 12545 && gid <= 13057)) table = data.Corod_SE_and_R;
      else if (gid === 21 || [16385,16389,16390,16391,16398].includes(gid)) table = data.Fiberflex_16385_16389_16390_16391_WFTADV_16398;
      else if (gid === 16386) table = data.PetroRod_16386;
      else if (gid === 16387) table = data.NorrisFG_16387;
      else if (gid === 16388) table = data.Durarod_16388;
      else if (gid === 16393) table = data.Fiberod_and_CCR_16393;
      const hit = table?.find((r) => Math.abs(r.diameter_in - d) < 0.02);
      if (hit?.weight_lb_per_ft) return hit.weight_lb_per_ft;
      if (g.isCF) return (Math.PI / 4) * d * d * ((g.density || 100) / 144);
    }
    const standard = GRoD.ROD_DIAMETERS.find((r) => Math.abs(r.d - d) < 0.01);
    return standard ? (isSteel ? standard.steelWeight : standard.fgWeight) : (Math.PI / 4) * d * d * ((isSteel ? 491 : 130) / 144) * 1.07;
  };
  GRoD.parseSurveyText = (text) => String(text || '').trim().split(/\r?\n/).map((line) => {
    const c = line.trim().split(/[\s,;\t]+/); return c.length >= 2 ? { md: parseFloat(c[0]), inc: parseFloat(c[1]), az: parseFloat(c[2]) || 0 } : null;
  }).filter((x) => x && Number.isFinite(x.md) && Number.isFinite(x.inc)).sort((a,b) => a.md-b.md);

  const STORE = 'grod-public-catalog-overrides-v1';
  const CAT = { units:'PUMPING_UNITS', rodGrades:'ROD_GRADES', rodGuides:'ROD_GUIDE_CATALOG', motors:'MOTOR_CATALOG', tubing:'TUBING_CATALOG', counterweights:'COUNTERWEIGHT_CATALOG', cranks:'CRANK_CATALOG' };
  let custom = {};
  try { custom = JSON.parse(root.localStorage.getItem(STORE) || '{}') || {}; } catch (_) {}
  function rows(cat) { return GRoD[CAT[cat]] || []; }
  function list(cat) {
    const base = rows(cat).map((x) => ({ ...x }));
    for (const x of (custom[cat] || [])) { const i = base.findIndex((b) => String(b.id) === String(x.id)); if (i < 0) base.push({ ...x }); else base[i] = { ...x }; }
    return base;
  }
  function save() { root.localStorage.setItem(STORE, JSON.stringify(custom)); }
  GRoD.CatalogAdmin = {
    STORAGE_KEY: STORE,
    getList: list,
    upsertItem(cat, item) { custom[cat] ||= []; const i = custom[cat].findIndex((x) => String(x.id) === String(item.id)); if (i < 0) custom[cat].push({ ...item }); else custom[cat][i] = { ...item }; save(); },
    deleteItem(cat, id) { custom[cat] = (custom[cat] || []).filter((x) => String(x.id) !== String(id)); save(); },
    exportJson() { return JSON.stringify(custom, null, 2); },
    importJson(text) { const parsed = JSON.parse(text); if (!parsed || typeof parsed !== 'object') throw new Error('Invalid catalog JSON.'); custom = parsed; save(); },
    resetAll() { custom = {}; save(); }
  };
})(window.GRoD = window.GRoD || {}, window);
