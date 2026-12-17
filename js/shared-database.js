/* Shared read-only equipment data generated from DbExport. */
(function (root) {
  'use strict';
  const scriptUrl = document.currentScript && document.currentScript.src;
  const base = scriptUrl ? new URL('../shared-database/', scriptUrl) : new URL('../shared-database/', location.href);
  const pending = new Map();
  function load(path) {
    if (!/^[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/.test(path)) return Promise.reject(new Error('Invalid shared database table path.'));
    if (!pending.has(path)) {
      pending.set(path, fetch(new URL(`${path}.json`, base)).then((response) => {
        if (!response.ok) throw new Error(`Could not load shared database table ${path}.`);
        return response.json();
      }));
    }
    return pending.get(path);
  }
  async function counterbalance() {
    const [cranks, masters, auxWeights, crankMasters, masterAux] = await Promise.all([
      load('CBal/Cranks'), load('CBal/MasterWeights'), load('CBal/AuxiliaryWeights'),
      load('CBal/CranksMasterWeights'), load('CBal/CranksMasterAuxiliaryWeights')
    ]);
    const masterById = new Map(masters.records.map((row) => [row.MID, row]));
    const auxById = new Map(auxWeights.records.map((row) => [row.AID, row]));
    const masterRows = new Map(crankMasters.records.map((row) => [row.RID, row]));
    const auxByMasterRow = new Map();
    for (const row of masterAux.records) {
      if (!masterRows.has(row.RID) || !auxById.has(row.AID)) continue;
      if (!auxByMasterRow.has(row.RID)) auxByMasterRow.set(row.RID, []);
      const weight = auxById.get(row.AID);
      auxByMasterRow.get(row.RID).push({
        id: row.AID,
        name: weight.AuxiliaryWeightID,
        weightLb: Number(weight.AuxiliaryWeight),
        dcgIn: Number(row.AuxiliaryWeightDCG)
      });
    }
    const mastersByCrank = new Map();
    for (const row of crankMasters.records) {
      const weight = masterById.get(row.MID);
      if (!weight) continue;
      if (!mastersByCrank.has(row.CID)) mastersByCrank.set(row.CID, []);
      mastersByCrank.get(row.CID).push({
        id: row.RID,
        mid: row.MID,
        name: weight.MasterWeightID,
        weightLb: Number(weight.MasterWeight),
        dcgIn: Number(row.MasterWeightDCG),
        maxMoveIn: Number(row.MaxPossibleMovingDistance),
        auxWeights: auxByMasterRow.get(row.RID) || []
      });
    }
    return cranks.records.map((row) => ({
      id: row.CID,
      crankId: row.CrankID,
      manufacturer: row.ManufactureID,
      description: row.CrankDescription,
      crankMoment: Number(row.CrankMoment),
      crankScale: Number(row.CrankScale),
      measurementType: row.MeasurementType,
      masterWeights: mastersByCrank.get(row.CID) || []
    })).filter((crank) => crank.masterWeights.length > 0);
  }
  function fourBarStrokeIn({ A, P, C, K, R }) {
    const L1 = Math.max(5, R || 47), L2 = Math.max(10, K || 186);
    const L3 = Math.max(10, C || 120), L4 = Math.max(10, P || 144), L5 = Math.max(10, A || 155);
    let min = Infinity, max = -Infinity;
    for (let degree = 0; degree < 360; degree++) {
      const theta = degree * Math.PI / 180;
      const cosB = Math.cos(theta), sinB = Math.sin(theta);
      const v0sq = Math.max(1e-4, L1 * L1 + L2 * L2 + 2 * L1 * L2 * cosB);
      const v0 = Math.sqrt(v0sq);
      const cosV2 = Math.max(-0.99999, Math.min(0.99999, (v0sq + L3 * L3 - L4 * L4) / (2 * L3 * v0)));
      const v2 = Math.acos(cosV2);
      const sinV4 = Math.max(-0.99999, Math.min(0.99999, (L1 * sinB) / v0));
      const cosV4 = (L2 + L1 * cosB) / v0;
      const v4 = Math.atan2(sinV4, cosV4);
      const psi = -(v2 + v4);
      const pos = L5 * psi;
      min = Math.min(min, pos);
      max = Math.max(max, pos);
    }
    return Math.max(10, max - min);
  }
  async function gsdynoCatalog() {
    const [units, cranks] = await Promise.all([
      load('LufkinMaintained/PumpingUnits'), counterbalance()
    ]);
    const crankByMoment = new Map(cranks.map((crank) => [String(crank.crankMoment), crank]));
    const normalizeCrankId = (value) => String(value || '').replace(/\bcranks?\b/ig, '').replace(/[^A-Za-z0-9]/g, '').toLowerCase();
    const crankByName = new Map();
    for (const crank of cranks) {
      const key = normalizeCrankId(crank.crankId);
      if (key && !crankByName.has(key)) crankByName.set(key, crank);
    }
    const out = [];
    for (const row of units.records) {
      if (row.UnitType !== '1') continue; // GSDyno's beam solver currently models conventional four-bar units.
      const unit = {
        unitKey: `DB-${row.ID}`,
        unitDesc: row.UnitDescription || row.UnitID,
        dbUnitId: row.UnitID,
        gbRating: Number(row.ReducerRating) * 1000,
        structLoad: Number(row.StructureRating),
        A: Number(row.A_OR_ChainWeight), P: Number(row.P_OR_DrumInertia),
        C: Number(row.C_OR_DrumDiameter), I: Number(row.I_OR_WeightBoxWeight), K: Number(row.K),
        crankLength: 0,
        crankEffect: Number(row.CBalTorque),
        B_Unbal: Number(row.StructureUnbalance),
        crankId: row.CrankID,
        masterWeights: (crankByMoment.get(String(row.CBalTorque)) || crankByName.get(normalizeCrankId(row.CrankID)))?.masterWeights || [],
        strokes: []
      };
      if (![unit.gbRating, unit.structLoad, unit.A, unit.P, unit.C, unit.I, unit.K, unit.crankEffect].every(Number.isFinite)) continue;
      const holes = Math.min(5, Math.max(0, Number(row.NumCrankHoles) || 0));
      for (let i = 1; i <= holes; i++) {
        const R = Number(row[`DimR${i}_OR_${['TransMechWeight','BeltingStretch','BeltWeight','SprocketRadius','SprocketInertia'][i - 1]}`]);
        if (!(R > 0)) continue;
        const sl = fourBarStrokeIn({ A: unit.A, P: unit.P, C: unit.C, K: unit.K, R });
        unit.strokes.push({ sl: Math.round(sl * 100) / 100, r: R, hole: i });
      }
      if (unit.strokes.length) out.push(unit);
    }
    return out;
  }
  root.SharedDatabase = { load, counterbalance, gsdynoCatalog };
})(window);
