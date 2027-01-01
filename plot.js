import { t } from "./locale.js";
import { units, check, num } from "./core.js";
export function draw(
  { iso, data, used, means, fits, lo, hi, grid },
  mode,
  a,
  dark,
  compact = false,
) {
  const [qu, tu, cu] = a.slice(12);
  const Q = units.q[qu],
    C = units.C[cu],
    X = iso ? C : units.t[tu];
  const xLabel = iso ? "Ce (" + cu + ")" : "Time (" + tu + ")",
    qLabel = (iso ? "qe" : "qt") + " (" + qu + ")";
  const labels = [
    [xLabel, qLabel],
    ["Observed (" + qu + ")", "Predicted (" + qu + ")"],
    ["Fitted (" + qu + ")", "Residual (" + qu + ")"],
    [xLabel, "Residual (" + qu + ")"],
    [xLabel, "Mean " + qLabel],
    [xLabel, "Ct (" + cu + ")"],
    [xLabel, "C/C0"],
    [xLabel, "Removal (%)"],
  ][mode].map(t);
  const colors = dark
    ? ["#77caff", "#ffa666", "#5be1ba", "#fa9bc3", "#f9dc60", "#afaaff"]
    : ["#006aaf", "#c14f00", "#008561", "#ad4982", "#886400", "#6247ba"];
  const ink = dark ? "#dceafa" : "#1a374d",
    paper = dark ? "#192b39" : "white",
    line = dark ? "#41515d" : "#dee6ed";
  const series = [],
    legend = [];
  function add(name, color, points, type = "dot") {
    if (name) legend.push({ name, color, type });
    if (points.length) series.push({ points, color, type });
  }
  if (mode === 0 || mode >= 5) {
    for (const out of [false, true]) {
      const pts = data
        .filter((r) => Boolean(r.reason) === out)
        .map((r) => [
          r.x / X,
          mode === 0
            ? r.q / Q
            : mode === 5
              ? r.r / C
              : mode === 6
                ? r.ratio
                : r.removal,
        ]);
      if (pts.length)
        add(out ? "Excluded" : "Included", ink, pts, out ? "open" : "dot");
    }
  }
  if (mode === 4)
    add(
      "Mean ± SD",
      ink,
      means.map((r) => [r.x / X, r.mean / Q, (r.sd ?? 0) / Q]),
    );
  fits.forEach((f, i) => {
    if (mode === 0) {
      const pts = grid.filter((x) => x > 0 || f.name !== "Temkin");
      for (const [j, filter] of [
        (x) => x >= lo && x <= hi,
        (x) => x <= lo,
        (x) => x >= hi,
      ].entries()) {
        const path = pts.filter(filter);
        if (path.length > 1)
          add(
            j ? null : f.name,
            colors[i],
            path.map((x) => [x / X, f.predict(x) / Q]),
            j ? "dash" : "curve",
          );
      }
    } else if (mode < 4)
      add(
        f.name,
        colors[i],
        used.map((r, j) => {
          const pred = f.pred[j] / Q;
          return mode === 1
            ? [r.q / Q, pred]
            : [mode === 2 ? pred : r.x / X, r.q / Q - pred];
        }),
      );
  });
  if (series.some((s) => s.type === "dash"))
    legend.push({ name: "Extrapolation", color: ink, type: "dash" });
  const fs = +a[11],
    top = a[10] === "Top",
    columns = compact ? 2 : 4,
    width = compact ? 420 : 800,
    rows = Math.ceil(legend.length / columns),
    H = 385 + rows * 30,
    T = top ? rows * 30 + 16 : 16,
    B = T + 305,
    L = 97,
    R = width - 28;
  let svg =
    '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="' +
    labels.join(" " + t("versus") + " ") +
    '" width="' +
    width +
    '" height="' +
    H +
    '" viewBox="0 0 ' +
    width +
    " " +
    H +
    '" font-family="Arial,sans-serif" font-size="' +
    fs +
    '" fill="' +
    ink +
    '"><rect width="100%" height="100%" fill="' +
    paper +
    '"/>';
  const text = (x, y, s, extra = "") =>
    (svg +=
      '<text x="' +
      x +
      '" y="' +
      y +
      '" text-anchor="middle" ' +
      extra +
      ">" +
      String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
      "</text>");
  const stroke = (x, y, u, v, color, dash = false, w = 1) =>
    (svg +=
      '<path d="M' +
      x +
      " " +
      y +
      "L" +
      u +
      " " +
      v +
      '" stroke="' +
      color +
      '" stroke-width="' +
      w +
      '" ' +
      (dash ? 'stroke-dasharray="7 5"' : "") +
      "/>");
  function mark(x, y, c, type) {
    if (["curve", "dash"].includes(type))
      return stroke(x - 10, y, x + 10, y, c, type === "dash", +a[9]);
    svg +=
      (a[8] === "Circle"
        ? '<circle cx="' + x + '" cy="' + y + '" r="4"'
        : '<rect x="' +
          (x - 4) +
          '" y="' +
          (y - 4) +
          '" width="8" height="8"') +
      ' fill="' +
      (type === "open" ? paper : c) +
      '" stroke="' +
      c +
      '" stroke-width="1.5"/>';
  }
  const all = series.flatMap((s) => s.points);
  check(all.length, "No plot data");
  const scales = [0, 1].map((i) => {
    const log = a[6 + i] === "Log",
      v = all.flatMap((p) => (i && p[2] ? [p[1] - p[2], p[1] + p[2]] : [p[i]]));
    if (i && (mode === 2 || mode === 3)) v.push(0);
    const F = (x) => {
      check(
        !log || x > 0,
        "Log axes require strictly positive values including error bars.",
      );
      return num(log ? Math.log10(x) : x);
    };
    const min = F(Math.min(...v)),
      max = F(Math.max(...v)),
      pad = (max - min || 1) * 0.055;
    const l = a[2 + i * 2]
      ? F(num(a[2 + i * 2]))
      : min === 0 && !log
        ? 0
        : min - pad;
    const h = a[3 + i * 2] ? F(num(a[3 + i * 2])) : max + pad;
    check(h > l, "Maximum must exceed minimum");
    const pos = (z) =>
      i ? B - ((B - T) * (z - l)) / (h - l) : L + ((R - L) * (z - l)) / (h - l);
    const timeTicks =
      !i &&
      !iso &&
      [0, 3, 4, 5, 6, 7].includes(mode) &&
      !log &&
      min === 0 &&
      max > 0 &&
      !a[2] &&
      !a[3];
    const count = compact && !i ? 3 : timeTicks ? 6 : 5;
    for (let j = 0; j <= count; j++) {
      const z = timeTicks ? (max * j) / count : l + ((h - l) * j) / count,
        p = pos(z),
        tick = +(log ? 10 ** z : z).toPrecision(3);
      if (i) {
        stroke(L, p, R, p, line);
        text(58, p + 5, tick);
      } else {
        stroke(p, B, p, T, line);
        text(p, B + 24, tick);
      }
    }
    return {
      pos: (v) => pos(F(v)),
      l: log ? 10 ** l : l,
      h: log ? 10 ** h : h,
    };
  });
  const [sx, sy] = scales,
    x = sx.pos,
    y = sy.pos;
  stroke(L, T, L, B, ink);
  stroke(L, B, R, B, ink);
  text((L + R) / 2, B + 51, a[0] || labels[0]);
  text(
    0,
    0,
    a[1] || labels[1],
    'transform="translate(16 ' + (B + T) / 2 + ') rotate(-90)"',
  );
  legend.forEach(({ name, color, type }, i) => {
    let u = 32 + (i % columns) * 195,
      v = (top ? 20 : B + 84) + 30 * Math.floor(i / columns);
    mark(u, v - 4, color, type);
    text(u + 88, v, t(name));
  });
  svg +=
    '<defs><clipPath id="plotArea"><rect x="' +
    (L - 5) +
    '" y="' +
    (T - 5) +
    '" width="' +
    (R - L + 10) +
    '" height="' +
    (B - T + 10) +
    '"/></clipPath></defs><g clip-path="url(#plotArea)">';
  if (mode === 2 || mode === 3) stroke(L, y(0), R, y(0), ink, true);
  if (mode === 1) {
    const low = Math.max(sx.l, sy.l),
      high = Math.min(sx.h, sy.h);
    if (high > low)
      for (let j = 0; j < 100; j++) {
        let u = low + (j * (high - low)) / 100,
          v = u + (high - low) / 100;
        stroke(x(u), y(u), x(v), y(v), ink);
      }
  }
  for (const { points, color, type } of series.reverse()) {
    if (type === "dash" || type === "curve")
      svg +=
        '<polyline fill="none" stroke="' +
        color +
        '" stroke-width="' +
        a[9] +
        '" ' +
        (type === "dash" ? 'stroke-dasharray="7 5"' : "") +
        ' points="' +
        points.map(([u, v]) => x(u) + "," + y(v)).join(" ") +
        '"/>';
    else
      for (const [u, v, e] of points) {
        if (e) {
          stroke(x(u), y(v - e), x(u), y(v + e), color);
          for (const h of [v - e, v + e])
            stroke(x(u) - 5, y(h), x(u) + 5, y(h), color);
        }
        mark(x(u), y(v), color, type);
      }
  }
  return svg + "</g></svg>";
}
export async function imageFile(svg, type) {
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], {
    type: "image/svg+xml",
  });
  if (type === "svg") return blob;
  const img = new Image(),
    url = URL.createObjectURL(blob);
  try {
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = 3200;
    c.height = Math.round((img.naturalHeight * c.width) / img.naturalWidth);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((resolve) => c.toBlob(resolve));
  } finally {
    URL.revokeObjectURL(url);
  }
}
