/**
 * GSDyno-Suite - unit / counterweight CATALOG (js/gb_catalog.js)
 * Replaces the old gb_database.js in the public app.
 * The server only publishes names, stroke lengths and counterweight weight/arm.
 * Unit geometry stays on the server. Units the user types in themselves are kept in this browser.
 */
(function (root) {
  'use strict';
  const GSDyno = (root.GSDyno = root.GSDyno || {});
  const LS_KEY = 'gsdyno-custom-db';

  let server = { units: [], strokes: {}, counterweights: [] };
  let custom = { units: {}, strokes: {}, counterweights: {} };

  function load() {
    try {
      const j = JSON.parse(root.localStorage.getItem(LS_KEY) || 'null');
      if (j && typeof j === 'object') custom = { units: j.units || {}, strokes: j.strokes || {}, counterweights: j.counterweights || {} };
    } catch (_) { /* ignore */ }
  }
  function save() { try { root.localStorage.setItem(LS_KEY, JSON.stringify(custom)); } catch (_) { /* ignore */ } }
  load();

  const isServerUnit = (k) => server.units.some((u) => u.unitKey === k);

  function getUnits() {
    const out = server.units.map((u) => ({ unitKey: u.unitKey, unitDesc: u.unitDesc, custom: false }));
    Object.values(custom.units).forEach((u) => {
      const i = out.findIndex((x) => x.unitKey === u.unitKey);
      const row = { unitKey: u.unitKey, unitDesc: u.unitDesc, custom: true };
      if (i >= 0) out[i] = row; else out.push(row);
    });
    return out;
  }
  function getUnit(key) {
    if (!key) return null;
    if (custom.units[key]) return Object.assign({ custom: true }, custom.units[key]);
    const u = server.units.find((x) => x.unitKey === key);
    return u ? Object.assign({ custom: false }, u) : null;
  }
  function getStrokes(key) {
    if (!key) return [];
    const map = new Map();
    (server.strokes[key] || []).forEach((stroke) => map.set(stroke.sl, { ...stroke, custom: false }));
    (custom.strokes[key] || []).forEach((s) => map.set(s.sl, { sl: s.sl, r: s.r, custom: true }));
    return Array.from(map.values()).sort((a, b) => b.sl - a.sl);
  }
  function getCounterweights(unitKey = '') {
    const map = new Map();
    const units = unitKey ? server.units.filter((u) => u.unitKey === unitKey) : server.units;
    units.forEach((u) => (u.masterWeights || []).forEach((c) => map.set(c.id, Object.assign({ cwType: c.name, weight: c.weightLb, armLength: 0 }, c))));
    server.counterweights.forEach((c) => map.set(c.cwType, c));
    const isSharedUnit = unitKey && server.units.some((u) => u.unitKey === unitKey);
    if (!isSharedUnit) Object.values(custom.counterweights).forEach((c) => map.set(c.cwType, c));
    return Array.from(map.values());
  }
  const getCounterweight = (t, unitKey = '') => (t ? getCounterweights(unitKey).find((c) => String(c.id ?? c.cwType) === String(t) || c.cwType === t) || null : null);
  function getAuxiliaryWeights(unitKey, masterId) {
    const unit = server.units.find((u) => u.unitKey === unitKey);
    const master = unit?.masterWeights?.find((w) => String(w.id) === String(masterId));
    return master?.auxWeights || [];
  }
  function getAuxiliaryWeight(id, unitKey, masterId) {
    return getAuxiliaryWeights(unitKey, masterId).find((w) => String(w.id) === String(id)) || null;
  }

  function getSummary() {
    const nCustom = Object.keys(custom.units).length + Object.keys(custom.counterweights).length;
    return {
      source: nCustom ? `shared database + ${nCustom} custom` : 'shared database',
      unitCount: getUnits().length,
      cwCount: getCounterweights().length
    };
  }

  /* Shared catalog geometry is sent to the protected solver with each request. */
  function unitStrokeFields(unitKey, strokeLength) {
    const u = getUnit(unitKey);
    if (!u) return {};
    const st = getStrokes(unitKey).find((s) => Math.abs(s.sl - strokeLength) < 0.01);
    const out = {};
    if (u.custom) {
      const { unitKey: uk, unitDesc, gbRating, structLoad, A, P, C, I, K, crankLength, crankEffect, B_Unbal } = u;
      out.customUnit = { unitKey: uk, unitDesc, gbRating, structLoad, A, P, C, I, K, crankLength, crankEffect, B_Unbal };
    } else {
      const { unitKey: uk, unitDesc, gbRating, structLoad, A, P, C, I, K, crankLength, crankEffect, B_Unbal } = u;
      out.customUnit = { unitKey: uk, unitDesc, gbRating, structLoad, A, P, C, I, K, crankLength, crankEffect, B_Unbal };
    }
    if (st) out.customStroke = { sl: st.sl, r: st.r };
    return out;
  }

  async function initDatabases(onUpdated) {
    const units = await root.SharedDatabase.gsdynoCatalog();
    server = {
      units,
      strokes: Object.fromEntries(units.map((u) => [u.unitKey, u.strokes])),
      counterweights: []
    };
    if (typeof onUpdated === 'function') onUpdated(getSummary());
    return getSummary();
  }

  function addUnit(unit) {
    const key = String(unit.unitKey || '').trim();
    if (!key) throw new Error('Unit Key is required.');
    const dims = ['gbRating', 'structLoad', 'A', 'P', 'C', 'I', 'K', 'crankLength'];
    for (const f of dims) if (!Number.isFinite(parseFloat(unit[f]))) throw new Error(`Valid numeric value required for ${f}.`);
    custom.units[key] = {
      unitKey: key, unitDesc: String(unit.unitDesc || key).trim(),
      gbRating: parseFloat(unit.gbRating), structLoad: parseFloat(unit.structLoad),
      A: parseFloat(unit.A), P: parseFloat(unit.P), C: parseFloat(unit.C), I: parseFloat(unit.I), K: parseFloat(unit.K),
      crankLength: parseFloat(unit.crankLength), crankEffect: parseFloat(unit.crankEffect) || 0, B_Unbal: parseFloat(unit.B_Unbal) || 0
    };
    save();
    return custom.units[key];
  }
  function addStroke(unitKey, strokeLength, crankRadiusR) {
    const key = String(unitKey || '').trim();
    const sl = parseFloat(strokeLength), r = parseFloat(crankRadiusR);
    if (!key) throw new Error('Unit Key is required.');
    if (!getUnit(key)) throw new Error(`Unit "${key}" does not exist.`);
    if (!Number.isFinite(sl) || sl <= 0 || !Number.isFinite(r) || r <= 0) throw new Error('Stroke Length and Crank Radius R must be positive numbers.');
    const list = (custom.strokes[key] = custom.strokes[key] || []);
    const ex = list.find((s) => Math.abs(s.sl - sl) < 0.01);
    if (ex) ex.r = r; else list.push({ sl, r });
    save();
    return getStrokes(key);
  }
  function addCounterweight(cwType, weight, armLength) {
    const type = String(cwType || '').trim();
    const w = parseFloat(weight), a = parseFloat(armLength);
    if (!type) throw new Error('Counterweight Type is required.');
    if (!Number.isFinite(w) || w < 0 || !Number.isFinite(a) || a < 0) throw new Error('Weight and Arm Length must be non-negative numbers.');
    custom.counterweights[type] = { cwType: type, weight: w, armLength: a };
    save();
    return custom.counterweights[type];
  }

  /* Import: everything in the file becomes a custom entry kept in this browser */
  function importDatabaseText(text, fileName) {
    const j = JSON.parse(text);
    if (!j || typeof j !== 'object') throw new Error('Invalid database JSON object.');
    (j.units || []).forEach((u) => { if (u && u.unitKey) addUnit(u); });
    (j.strokes || []).forEach((s) => { if (s && s.unitKey && getUnit(String(s.unitKey).trim())) addStroke(s.unitKey, s.strokeLength, s.R); });
    (j.counterweights || []).forEach((c) => { if (c && c.cwType) addCounterweight(c.cwType, c.weight, c.armLength); });
    return getSummary();
  }
  function exportDatabaseObject() {
    const strokes = [];
    Object.keys(custom.strokes).forEach((k) => custom.strokes[k].forEach((s) => strokes.push({ unitKey: k, strokeLength: s.sl, R: s.r })));
    return { units: Object.values(custom.units), strokes, counterweights: Object.values(custom.counterweights) };
  }
  function downloadDatabaseJSON() {
    const blob = new Blob([JSON.stringify(exportDatabaseObject(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'my_database.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  GSDyno.GBDatabase = {
    initDatabases, importDatabaseText, addUnit, addStroke, addCounterweight,
    exportDatabaseObject, downloadDatabaseJSON, getSummary,
    getUnits, getUnit, getStrokes, getCounterweights, getCounterweight,
    getAuxiliaryWeights, getAuxiliaryWeight, unitStrokeFields
  };
})(window);
