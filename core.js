import { Matrix, solve, SVD } from "ml-matrix";
import jstat from "jstat";
export function check(ok, message) {
  if (!ok) throw Error(message);
}
export function num(v, field = "Value") {
  check(
    typeof v === "number" ||
      (typeof v === "string" &&
        /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v.trim())),
    field + " missing or invalid",
  );
  check(Number.isFinite(+v), field + " outside numeric range");
  return +v;
}
export const units = {
  C: { "mg/L": 1, "µg/L": 0.001, "ng/L": 1e-6, "g/L": 1000 },
  V: { mL: 0.001, L: 1 },
  m: { mg: 0.001, g: 1, kg: 1000 },
  t: { h: 1, min: 1 / 60, s: 1 / 3600, d: 24 },
  q: { "mg/g": 1, "µg/g": 0.001, "mg/kg": 0.001, "g/g": 1000 },
};
export function batch(c, r, v, m) {
  [c, r, v, m] = [c, r, v, m].map((a) => num(a));
  check(
    c > 0 && r >= 0 && v > 0 && m > 0,
    "Require positive C0, volume and mass, and nonnegative Ct or Ce",
  );
  let result = {
    c,
    r,
    v,
    m,
    d: m / v,
    q: ((c - r) * v) / m,
    ratio: r / c,
    removal: 100 * (1 - r / c),
  };
  Object.values(result).forEach((x) => num(x));
  return result;
}
// Relative only: a fixed absolute tolerance would merge distinct dilute doses.
function roundoffEqual(a, b) {
  return (
    Math.abs(a - b) <= 8 * Number.EPSILON * Math.max(Math.abs(a), Math.abs(b))
  );
}

// Compare to a fixed minimum, never to the last member of a chain.
// Use the shortest original representation for display, preserving row order.
export function doseGroups(rows) {
  const groups = [],
    lookup = new Map();
  for (const d of [...new Set(rows.map((r) => r.d))].sort((a, b) => a - b)) {
    let g = groups.at(-1);
    if (!g || !roundoffEqual(g.min, d)) {
      g = { min: d, label: d, rows: [] };
      groups.push(g);
    }
    if (String(d).length < String(g.label).length) g.label = d;
    lookup.set(d, g);
  }
  const ordered = new Map();
  for (const row of rows) {
    const g = lookup.get(row.d);
    g.rows.push(row);
    ordered.set(g.label, g.rows);
  }
  return ordered;
}

function moments(a) {
  check(a.length, "No data");
  const values = a.map((x) => num(x)),
    n = values.length;
  let lo = values[0],
    hi = lo;
  for (const v of values) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  if (lo === hi) return { n, mean: lo, ss: 0, constant: true };
  // Center near the data before summing, including for large baselines.
  const origin = lo / 2 + hi / 2;
  const offsets = values.map((v) => v - origin);
  const center = offsets.reduce((s, x) => s + x, 0) / n;
  const ss = num(offsets.reduce((s, x) => s + (x - center) ** 2, 0));
  return { n, mean: num(origin + center), ss, constant: roundoffEqual(lo, hi) };
}
export function stats(a) {
  const { n, mean, ss } = moments(a);
  const sd = n > 1 ? Math.sqrt(ss / (n - 1)) : null;
  return {
    n,
    mean: num(mean),
    sd: sd === null ? null : num(sd),
    RSD: sd !== null && mean !== 0 ? num((100 * sd) / Math.abs(mean)) : null,
    SE: sd === null ? null : sd / Math.sqrt(n),
  };
}
export function select(rows, dose, lo, hi, reasons = {}) {
  check(lo >= 0 && hi >= lo, "Invalid fitting interval");
  const groups = doseGroups(rows);
  const selected =
    groups.get(dose) ??
    [...groups.values()].find((group) => group.some((r) => r.d === dose)) ??
    [];
  return selected.map((r) => {
    const why = reasons[r.id]?.trim();
    check(!(r.id in reasons) || why, "Give a reason for excluding row " + r.id);
    return {
      ...r,
      reason: why || (r.x < lo || r.x > hi ? "Outside range" : ""),
    };
  });
}
const exp = (x) => -Math.expm1(-x),
  sat = (x) => x / (1 + x);
function model(eq, names, fn, start) {
  return { eq, names: names.split("|"), fn, start };
}
export function models(X, Y) {
  check(X > 0 && Y > 0, "Need positive x and uptake");
  const Q = 1.1 * Y,
    k = 2 / X,
    a = 1 / X;
  const two =
    "Q plateau (mg/g)|f fast share (1)|s slow rate (1/h)|b rate gap (1/h)";
  const mix =
    (F) =>
    (t, [q, f, s, b]) =>
      q * (f * F((s + b) * t) + (1 - f) * F(s * t));
  return {
    PFO: model(
      "Q(1 − exp(−kt))",
      "Q plateau (mg/g)|k rate (1/h)",
      (t, [q, k]) => q * exp(k * t),
      [Q, k],
    ),
    PSO: model(
      "Q²kt/(1 + Qkt)",
      "Q plateau (mg/g)|k rate (g/mg/h)",
      (t, [q, k]) => q * sat(q * k * t),
      [Q, k / Q],
    ),
    "TRA-PFO": model(
      "Q[f F((s+b)t) + (1−f) F(st)], F(z) = 1 − exp(−z)",
      two,
      mix(exp),
      [Q, 0.5, a, 12 * a],
    ),
    "TRA-PSO": model(
      "Q[f F((s+b)t) + (1−f) F(st)], F(z) = z/(1+z)",
      two,
      mix(sat),
      [Q, 0.5, a, 12 * a],
    ),
    Elovich: model(
      "ln(1 + αβt)/β",
      "α initial rate (mg/g/h)|β curvature (g/mg)",
      (t, [u, v]) => Math.log1p(u * v * t) / v,
      [Y * k, 2 / Y],
    ),
    "Weber-Morris": model(
      "K√t + I",
      "K slope (mg/g/h^0.5)|I intercept (mg/g)",
      (t, [u, v]) => u * Math.sqrt(t) + v,
      [Y / Math.sqrt(X), 0.05 * Y],
    ),
    Langmuir: model(
      "QKC/(1 + KC)",
      "Q saturation (mg/g)|K affinity (L/mg)",
      (x, [q, k]) => q * sat(k * x),
      [Q, a],
    ),
    Freundlich: model(
      "K C^m",
      "K scale ((mg/g)(L/mg)^m)|m exponent (1)",
      (x, [u, v]) => u * x ** v,
      [Y / Math.sqrt(X), 0.5],
    ),
    Sips: model(
      "Q(KC)^m/(1 + (KC)^m)",
      "Q saturation (mg/g)|K affinity (L/mg)|m exponent (1)",
      (x, [q, u, v]) => q * sat((u * x) ** v),
      [Q, a, 1],
    ),
    Temkin: model(
      "B ln(AC)",
      "B slope (mg/g)|A affinity (L/mg)",
      (x, [u, v]) => u * Math.log(v * x),
      [Y / 3, 20 * a],
    ),
    "Redlich-Peterson": model(
      "KC/(1 + a C^g)",
      "K slope (L/g)|a scale ((L/mg)^g)|g exponent (1)",
      (x, [u, v, g]) => (u * x) / (1 + v * x ** g),
      [(3 * Y) / X, a ** 0.8, 0.8],
    ),
    Henry: model("KC", "K slope (L/g)", (x, [u]) => u * x, [Y / X]),
  };
}
export function bounds(M) {
  return M.start.map((v, i) => [
    v,
    M.names[i].startsWith("I ") ? -100 * v : 0,
    /^[fg] /.test(M.names[i]) ? 1 : M.names[i].startsWith("m ") ? 10 : v * 1e6,
  ]);
}
export function metrics(y, pred, p, likelihood = true) {
  const { n, ss: T, constant } = moments(y);
  check(n === pred.length && n > p, "Insufficient data");
  const e = y.map((v, i) => num(v - pred[i])),
    sum = (a) => num(a.reduce((s, v) => s + v, 0));
  const SSE = sum(e.map((x) => x * x)),
    R2 = constant || !T ? null : 1 - SSE / T,
    k = p + 1;
  const out = {
    SSE,
    RMSE: Math.sqrt(SSE / n),
    MAE: sum(e.map(Math.abs)) / n,
    R2,
    adjusted: R2 === null ? null : 1 - ((1 - R2) * (n - 1)) / (n - p),
  };
  if (likelihood && SSE > 1e-24 * sum(y.map((x) => x * x))) {
    const D = n * (Math.log(2 * Math.PI) + 1 + Math.log(SSE / n));
    Object.assign(out, {
      AIC: D + 2 * k,
      AICc: n > k + 1 ? D + (2 * k * n) / (n - k - 1) : null,
      BIC: D + k * Math.log(n),
    });
  }
  Object.values(out).forEach((x) => {
    if (x !== null) num(x);
  });
  return out;
}

// Damped least squares in scaled coordinates. Independent deterministic starts.
export function fit(name, rows, settings, weighted = false) {
  const x = rows.map((r) => num(r.x)),
    y = rows.map((r) => num(r.q)),
    n = x.length;
  check(n && Math.min(...x) >= 0, "No eligible data or negative x");
  check(name !== "Temkin" || Math.min(...x) > 0, "Temkin requires positive Ce");
  const X = Math.max(...x),
    Y = Math.max(...y),
    M = models(X, Y)[name];
  const B = (settings || bounds(M)).map((row) => row.map((v) => num(v))),
    p = M.start.length;
  check(
    n > p && new Set(x).size >= p,
    "Insufficient observations or distinct x values",
  );
  B.forEach(([v, l, h], i) =>
    check(
      l < h &&
        l <= v &&
        v <= h &&
        (/^[I] /.test(M.names[i]) || (l >= 0 && v > 0)) &&
        (!/^[fg] /.test(M.names[i]) || h <= 1),
      "Invalid guess or bounds for " + M.names[i],
    ),
  );
  const scale = B.map(([v], i) => Math.max(Math.abs(v), M.start[i] * 0.01));
  // A common SD multiplier must not change the objective's numerical scale.
  const sd = rows.map((r) => (weighted ? num(r.sigma, "SD") : 1));
  const minSD = Math.min(...sd);
  check(minSD > 0, "Positive SD required");
  const w = sd.map((s) => minSD / s / Y);
  check(
    w.every((v) => Number.isFinite(v) && v > 0),
    "Positive SD required",
  );
  const clamp = (z) =>
    z.map((v, i) =>
      Math.max(B[i][1] / scale[i], Math.min(B[i][2] / scale[i], v)),
    );
  const actual = (z) => z.map((v, i) => v * scale[i]);
  const residual = (z) => {
    const a = actual(z);
    return x.map((t, i) => (M.fn(t, a) - y[i]) * w[i]);
  };
  function jac(z) {
    const columns = z.map((v, i) => {
      const h = 1e-5 * Math.max(Math.abs(v), 0.0001);
      const up = clamp(z.with(i, v + h)),
        down = clamp(z.with(i, v - h));
      const L = residual(down);
      return residual(up).map((r, j) =>
        num((r - L[j]) / (up[i] - down[i]), "Derivative"),
      );
    });
    return new Matrix(columns).transpose();
  }
  const cost = (r) => r.reduce((s, v) => s + v * v, 0);
  let best;
  for (const factor of [1, 0.1, 10, 100, 0.01]) {
    let z = clamp(
      B.map(([v], i) => (v / scale[i]) * (i === p - 1 ? factor : 1)),
    );
    let r = residual(z),
      loss = cost(r),
      lambda = 0.001;
    if (!Number.isFinite(loss)) continue;
    for (let iter = 0; iter < 250; iter++) {
      const J = jac(z),
        T = J.transpose(),
        H = T.mmul(J),
        g = T.mmul(Matrix.columnVector(r)).to1DArray();
      const D = g.map((_, i) => Math.max(H.get(i, i), 1e-18));
      const projected = clamp(z.map((v, i) => v - g[i] / D[i]));
      if (
        loss < 1e-25 ||
        projected.every(
          (v, i) =>
            Math.abs(v - z[i]) * Math.sqrt(D[i]) <
            1e-8 * Math.max(Math.sqrt(loss), 1e-5),
        )
      ) {
        if (!best || loss < best.loss) best = { loss, z, iter };
        break;
      }
      // Keep outward-pointing active coordinates fixed while solving for free ones.
      projected.forEach((v, i) => {
        if (
          v !== z[i] ||
          !(v === B[i][1] / scale[i] || v === B[i][2] / scale[i])
        )
          return;
        for (let j = 0; j < p; j++) {
          H.set(i, j, 0);
          H.set(j, i, 0);
        }
        H.set(i, i, 1);
        g[i] = 0;
      });
      D.forEach((v, i) => H.set(i, i, H.get(i, i) + lambda * v));
      const delta = solve(H, Matrix.columnVector(g), true).to1DArray();
      const next = clamp(z.map((v, i) => v - delta[i])),
        trial = residual(next),
        s = cost(trial);
      if (s < loss) {
        z = next;
        r = trial;
        loss = s;
        lambda = Math.max(1e-13, lambda / 3);
      } else if ((lambda *= 8) > 1e15) break;
    }
  }
  check(best, "No convergence. Review range, starting values and bounds.");
  const { z, iter } = best,
    a = actual(z),
    predict = (t) => M.fn(t, a),
    pred = x.map(predict);
  const warnings = [];
  const J = jac(z),
    svd = new SVD(J),
    poor = svd.rank < p || svd.condition > 1e6;
  const edge = a.some(
    (v, i) => Math.min(v - B[i][1], B[i][2] - v) < 1e-6 * scale[i],
  );
  if (edge) warnings.push("At a bound");
  if (poor) warnings.push("Poor parameter identifiability");
  if (n <= 2 * p + 1) warnings.push("Few observations per parameter");
  if (
    pred.some((v) => v < 0) ||
    a.some((v) => v < 0) ||
    rows.some((r, i) => pred[i] > r.c / r.d)
  )
    warnings.push("Check physical limits");
  if (weighted) warnings.push("SD weighting, raw errors reported");
  const m = metrics(y, pred, p, !weighted && !edge && !poor);
  let ci = null;
  if (!weighted && !edge && !poor && n > 2 * p + 1 && m.AIC !== undefined) {
    const inv = svd.inverse(),
      cov = inv.mmul(inv.transpose());
    const intervals = a.map((v, i) => {
      const h =
        jstat.studentt.inv(0.975, n - p) *
        scale[i] *
        Math.sqrt((cov.get(i, i) * best.loss) / (n - p));
      return [v - h, v + h];
    });
    if (intervals.every(([l, h], i) => l > B[i][1] && h < B[i][2]))
      ci = intervals;
    else warnings.push("Uncertain parameters, interval crosses bounds");
  }
  return { name, M, B, a, ci, predict, pred, warnings, m, iter };
}
export function linear(name, rows, Q) {
  const first = name === "PFO",
    x = rows.map((r) => r.x);
  if (first)
    check(
      num(Q) > Math.max(...rows.map((r) => r.q)) && Q > 0,
      "Supply independent Q above all observed q",
    );
  else
    check(
      rows.every((r) => r.x > 0 && r.q > 0),
      "Linear PSO requires positive t and q",
    );
  const y = rows.map((r) => (first ? Math.log1p(-r.q / Q) : r.x / r.q));
  const u = first ? 0 : stats(x).mean,
    v = first ? 0 : stats(y).mean;
  const slope = num(
    x.reduce((s, t, i) => s + (t - u) * (y[i] - v), 0) /
      x.reduce((s, t) => s + (t - u) ** 2, 0),
  );
  const intercept = v - u * slope;
  const a = first
    ? [Number(Q), -slope]
    : [1 / slope, (slope * slope) / intercept];
  check(
    a.every((b) => b > 0 && Number.isFinite(b)),
    "Nonphysical linear estimate",
  );
  const M = models(1, 1)[name],
    predict = (t) => M.fn(t, a),
    pred = x.map(predict);
  return {
    name: name + " linear",
    M,
    a,
    pred,
    predict,
    warnings: ["Transformed fit, descriptive errors only"],
    m: metrics(
      rows.map((r) => r.q),
      pred,
      first ? 1 : 2,
      false,
    ),
  };
}

// Invert the same balance, with q in mg/g and dose in g/L.
export function solveBatch(target, c, r, v, m, q, d) {
  if (target === "C0") c = num(r) + (num(q) * num(m)) / num(v);
  if (target === "Ct or Ce") r = num(c) - (num(q) * num(m)) / num(v);
  if (target === "Mass") m = ((num(c) - num(r)) * num(v)) / num(q);
  if (target === "Volume") v = (num(q) * num(m)) / (num(c) - num(r));
  if (target === "Mass from dose") m = num(d) * num(v);
  return batch(c, r, v, m);
}
