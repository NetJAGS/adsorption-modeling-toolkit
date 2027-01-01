import test from "node:test";
import assert from "node:assert/strict";
import {
  doseGroups,
  models,
  fit,
  linear,
  batch,
  units,
  stats,
  metrics,
  select,
  num,
  bounds,
} from "../core.js";
import { parse, csv, workbook, load, sample } from "../data.ts";
import { readSheet } from "read-excel-file/browser";
const close = (x, y, t = 1e-7) =>
  assert.ok(Math.abs(x - y) <= t * Math.max(1, Math.abs(y)), x + " vs " + y);
test("Mass balance and conversions", () => {
  const b = batch(
    10000 * units.C["µg/L"],
    5,
    100 * units.V.mL,
    200 * units.m.mg,
  );
  close(b.q, 2.5);
  close(b.removal, 50);
  close(b.d, 2);
  close(b.q / units.q["µg/g"], 2500);
  close(2 * units.t.d, 48);
  close(3600 * units.t.s, 60 * units.t.min);
  close(1e6 * units.C["ng/L"], 1);
  assert.ok(batch(1, 2, 1, 1).q < 0);
});
test("Missing and nonphysical values", () => {
  for (const v of ["", " ", null, undefined, NaN, Infinity, "1g", "0xff"])
    assert.throws(() => num(v));
  for (const a of [
    [0, 1, 1, 1],
    [1, -1, 1, 1],
    [1, 0, 0, 2],
    [1, 2, 2, 0],
  ])
    assert.throws(() => batch(...a));
});
test("Sample SD, RSD and SE", () => {
  const s = stats([1, 2, 3]);
  close(s.mean, 2);
  close(s.sd, 1);
  close(s.RSD, 50);
  close(s.SE, 1 / Math.sqrt(3));
  assert.equal(stats([0]).sd, null);
  assert.equal(stats([-1, 1]).RSD, null);
});
test("Raw scale metrics and Gaussian penalties", () => {
  const s = metrics([1, 2, 3, 4], [1, 3, 2, 4], 1);
  close(s.SSE, 2);
  close(s.RMSE, Math.SQRT1_2);
  close(s.MAE, 0.5);
  close(s.R2, 0.6);
  close(s.adjusted, 0.6);
  close(s.AIC, 12.5789195433976);
  close(s.AICc, s.AIC + 12);
  close(s.BIC, 11.35150826564);
  assert.equal(metrics([1, 1], [1, 1], 1).R2, null);
  assert.equal(metrics([1, 2, 3], [1, 3, 2], 1).AICc, null);
  assert.equal(metrics([1, 2], [1, 2], 1).AIC, undefined);
});
test("Independent hand calculations at x=1", () => {
  const m = models(1, 1);
  const cases = {
    PFO: [[4, Math.LN2], 2],
    PSO: [[4, 0.25], 2],
    "TRA-PFO": [[4, 0.5, Math.LN2, Math.LN2], 2.5],
    "TRA-PSO": [[4, 0.5, 1, 2], 2.5],
    Elovich: [[Math.E - 1, 1], 1],
    "Weber-Morris": [[2, 1], 3],
    Langmuir: [[6, 2], 4],
    Freundlich: [[5, 0.7], 5],
    Sips: [[10, 2, 2], 8],
    Temkin: [[3, Math.E], 3],
    "Redlich-Peterson": [[6, 2, 0.7], 2],
    Henry: [[5], 5],
  };
  for (const [name, [params, y]] of Object.entries(cases))
    close(m[name].fn(1, params), y);
});
const M = models(10, 5);
function synthetic(name, a) {
  return Array.from({ length: 40 }, (_, i) => ({
    x: i + 1,
    q: M[name].fn(i + 1, a),
    sigma: 0.02,
  }));
}
for (const [name, m] of Object.entries(M))
  test("Recover " + name, () => {
    const a = name === "Sips" ? [5, 0.1, 1.4] : m.start;
    const f = fit(name, synthetic(name, a));
    f.a.forEach((v, i) => close(v, a[i], 1e-5));
    assert.ok(f.iter < 250);
  });
test("Dose, inclusive range, replicates and reason", () => {
  const rows = [0, 48, 48, 144, 24].map((x, id) => ({
    x,
    id,
    d: id === 4 ? 2 : 1,
  }));
  const r = select(rows, 1, 0, 48, { 1: "QC" });
  assert.equal(r.length, 4);
  assert.equal(r.filter((v) => !v.reason).length, 2);
  assert.equal(r[1].reason, "QC");
  assert.ok(r[3].reason);
  assert.throws(() => select(rows, 1, 0, 48, { 0: "" }));
  assert.throws(() => select(rows, 1, 48, 0));
});
test("Weighted, transformed and interval fits", () => {
  for (const k of ["PFO", "PSO"]) {
    const a = [8, 0.05],
      r = synthetic(k, a);
    close(linear(k, r, 8).a[1], 0.05);
    r.forEach((v, i) => (v.q += 0.01 * Math.sin(i)));
    assert.equal(fit(k, r, undefined, true).m.AIC, undefined);
    assert.ok(fit(k, r).ci);
  }
});
test("Insufficient, invalid bounds, zero Temkin and bad weights", () => {
  assert.throws(() => fit("PSO", [{ x: 1, q: 1 }]));
  const r = synthetic("PFO", [4, 1]);
  r[0].x = 0;
  r[0].sigma = 0;
  assert.throws(() => fit("Temkin", r));
  assert.throws(() => fit("PFO", r, undefined, true));
  const b = bounds(M.PFO);
  b[0][2] = 1;
  assert.throws(() => fit("PFO", r, b));
});
test("CSV round trip, tabs, malformed rows, spreadsheet safety", () => {
  for (const i of [false, true]) assert.equal(csv(parse(sample(i))), sample(i));
  assert.deepEqual(parse("A\tB\n1\t2")[1], ["1", "2"]);
  assert.throws(() => parse("A,B\n1,2,3"));
  assert.ok(csv([["=SUM(1)", -1]]).startsWith("'="));
});
test("XLSX import and multi-sheet workbook round trip", async () => {
  const data = [
    ["Sample", "Time"],
    ["Synthetic", 48],
  ];
  const blob = await workbook({ Input: data, Second: [["Value"], [2.5]] });
  const f = new File([blob], "input.xlsx");
  assert.equal(await load(f), csv(data));
  assert.deepEqual(await readSheet(f, 2), [["Value"], [2.5]]);
});
import { solveBatch } from "../core.js";
test("Inverse mass balance and undefined divisions", () => {
  for (const [k, i] of [
    ["C0", 0],
    ["Ct or Ce", 1],
    ["Volume", 2],
    ["Mass", 3],
    ["Mass from dose", 3],
  ]) {
    const args = [10, 5, 0.1, 0.2, 2.5, 2];
    args[i] = null;
    close(solveBatch(k, ...args).q, 2.5);
  }
  assert.throws(() => solveBatch("Volume", 1, 1, null, 2, 3));
});
import cases from "./reference.json" with { type: "json" };
const rowsOf = (c) => c.x.map((x, i) => ({ x, q: c.y[i], sigma: c.sd[i] }));
for (const c of cases)
  test("NumPy reference: " + c.name + (c.weighted ? " weighted" : ""), () => {
    const f = fit(c.name, rowsOf(c), undefined, c.weighted);
    assert.equal(f.a.length, c.parameters.length);
    f.a.forEach((v, i) => assert.ok(Math.abs(v / c.parameters[i] - 1) < 1e-6));
    for (const [k, v] of Object.entries(c.metrics)) close(f.m[k], v, 1e-8);
  });
test("Common SD rescaling leaves inverse-variance estimates unchanged", () => {
  const c = cases.at(-1);
  for (const factor of [1e-16, 1e16]) {
    const rows = rowsOf(c).map((r) => ({ ...r, sigma: r.sigma * factor }));
    const f = fit(c.name, rows, undefined, true);
    f.a.forEach((v, i) => close(v, c.parameters[i]));
  }
});
test("PFO at an active upper limit agrees with a scalar derivative root", () => {
  const rows = rowsOf(cases[0]);
  const f = fit("PFO", rows, [
    [6, 0, 7],
    [0.15, 0, 2],
  ]);
  close(f.a[0], 7);
  let lo = 0.1,
    hi = 0.5;
  for (let i = 0; i < 60; i++) {
    const k = (lo + hi) / 2;
    const slope = rows.reduce((sum, { x, q }) => {
      const z = Math.exp(-k * x);
      return sum + (7 * (1 - z) - q) * x * z;
    }, 0);
    if (slope > 0) hi = k;
    else lo = k;
  }
  close(f.a[1], lo);
  assert.ok(f.warnings.includes("At a bound"));
  assert.equal(f.ci, null);
  assert.equal(f.m.AIC, undefined);
});

test("Equivalent mg and mL ratios share one dose without losing exclusions", () => {
  const rows = [
    [30, 100],
    [105, 350],
    [210, 700],
    [30.000001, 100],
  ].map(([m, v], i) => ({
    ...batch(1, 0.5, v * units.V.mL, m * units.m.mg),
    id: i,
    x: i,
  }));
  const snapshot = structuredClone(rows);
  for (const dose of [0.3, rows[1].d]) {
    const group = select(rows, dose, 0, 1, { 1: "QC" });
    assert.deepEqual(
      group.map((r) => r.id),
      [0, 1, 2],
    );
    assert.deepEqual(
      group.map((r) => r.reason),
      ["", "QC", "Outside range"],
    );
  }
  assert.deepEqual(rows, snapshot);
});
test("Repeated decimal responses have exact zero dispersion", () => {
  for (const value of [0.1, -0.1, 1e-10, 1e9, 0]) {
    const s = stats([value, value, value]);
    assert.equal(s.mean, value);
    assert.equal(s.sd, 0);
    assert.equal(s.SE, 0);
    assert.equal(s.RSD, value === 0 ? null : 0);
  }
});
test("Henry fit on a constant decimal response has no R2", () => {
  const f = fit(
    "Henry",
    [1, 2, 3].map((x) => ({ x, q: 0.1 })),
  );
  assert.equal(f.m.R2, null);
  assert.equal(f.m.adjusted, null);
  close(f.m.SSE, 3 / 700, 1e-12);
});
test("R2 ignores roundoff but preserves real variation at small scales", () => {
  const flat = metrics([0.3, 0.1 + 0.2, 0.3], [0, 0, 0], 1);
  assert.equal(flat.R2, null);
  for (const scale of [1, 1e-12]) {
    const y = [1, 2, 3].map((x) => x * scale);
    assert.equal(metrics(y, y, 1).R2, 1);
    assert.ok(stats(y).sd > 0);
  }
});

test("Dose groups avoid chained rounding and retain small distinct doses", () => {
  const e = Number.EPSILON;
  for (const ds of [
    [1, 1 + 6 * e, 1 + 12 * e],
    [1 + 12 * e, 1 + 6 * e, 1],
  ]) {
    const rows = ds.map((d) => ({ d }));
    const groups = doseGroups(rows);
    assert.equal(groups.size, 2);
    assert.equal(groups.get(1).length, 2);
    for (const [d, g] of groups)
      assert.equal(select(rows, d, 0, 1).length, g.length);
  }
  assert.equal(doseGroups([{ d: 1e-18 }, { d: 2e-18 }]).size, 2);
});
