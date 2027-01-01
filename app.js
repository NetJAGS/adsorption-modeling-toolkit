import {
  doseGroups,
  solveBatch,
  batch,
  num,
  stats,
  select,
  models,
  fit,
  linear,
  bounds,
  units,
  check,
} from "./core.js";
import { csv, parse, load, workbook, sample } from "./data.ts";
import { t, translate, setLanguage } from "./locale.js";
import { draw, imageFile } from "./plot.js";
const $ = (id) => document.getElementById(id),
  val = (id) => $(id).value,
  on = (id) => $(id).checked;
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const fmt = (x) =>
  x == null ? "N/A" : typeof x === "number" ? +x.toPrecision(6) : esc(x);
const options = (list) =>
  list.map((s) => "<option>" + esc(s) + "</option>").join("");
const field = (id, label, v) =>
  "<label>" +
  label +
  (Array.isArray(v)
    ? '<select id="' + id + '">' + options(v) + "</select>"
    : '<input id="' + id + '" value="' + esc(v) + '">') +
  "</label>";
const table = (data) =>
  '<div class="scroll"><table>' +
  data
    .map(
      (r, i) =>
        "<tr>" +
        r
          .map((v) =>
            i ? "<td>" + fmt(v) + "</td>" : "<th>" + fmt(v) + "</th>",
          )
          .join("") +
        "</tr>",
    )
    .join("") +
  "</table></div>";
function save(name, data) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    data instanceof Blob
      ? data
      : new Blob([data], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "AdsorbLab-" + name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function guard(fn) {
  return async () => {
    try {
      $("error").textContent = "";
      const result = fn();
      if (result instanceof Promise) await result;
    } catch (e) {
      $("error").textContent = e.message;
      $("error").scrollIntoView({ block: "nearest" });
    } finally {
      translate();
    }
  };
}
let iso = false,
  rows = [],
  raw = [],
  dirty = false,
  tables,
  scene,
  synthetic = true;
const family = () => Object.keys(models(1, 1)).slice(iso ? 6 : 0, iso ? 12 : 6);
const xname = () => (iso ? "Ce (mg/L)" : "Time (h)");
const u = (id) => units[id][val("u" + id)];
const unitFields = (prefix, keys) =>
  keys
    .map((k) =>
      field(
        prefix + k,
        {
          C: "Concentration",
          V: "Volume",
          m: "Mass",
          t: "Time",
          q: "Capacity",
        }[k],
        Object.keys(units[k]),
      ),
    )
    .join("");
$("fields").innerHTML =
  field("target", "Solve for", [
    "Capacity",
    "C0",
    "Ct or Ce",
    "Volume",
    "Mass",
    "Mass from dose",
  ]) +
  field("q", "Capacity", 12) +
  field("d", "Dose (g/L)", 1) +
  field("c", "C0", 30) +
  field("r", "Ct or Ce", 18) +
  field("v", "Volume", 100) +
  field("m", "Mass", 100) +
  unitFields("b", ["C", "V", "m", "q"]) +
  field("mode", "Measurement", ["Time point", "Equilibrium"]);
function compute() {
  const factor = (k) => units[k][val("b" + k)];
  try {
    const target = val("target");
    for (const [id, k] of Object.entries({
      c: "C0",
      r: "Ct or Ce",
      v: "Volume",
      m: "Mass",
    }))
      $(id).disabled = target.startsWith(k);
    $("q").disabled = ["Capacity", "Mass from dose"].includes(target);
    $("d").disabled = target !== "Mass from dose";
    const get = (id, k) =>
      $(id).disabled
        ? null
        : num(
            val(id),
            {
              c: "C0",
              r: "Ct or Ce",
              v: "Volume",
              m: "Mass",
              q: "Capacity",
              d: "Dose",
            }[id],
          ) * (k ? factor(k) : 1);
    const b = solveBatch(
      target,
      get("c", "C"),
      get("r", "C"),
      get("v", "V"),
      get("m", "m"),
      get("q", "q"),
      get("d"),
    );
    $("answer").textContent =
      ($("mode").selectedIndex ? "qe" : "qt") +
      " = " +
      fmt(b.q / factor("q")) +
      " " +
      val("bq") +
      " · " +
      t("Dose") +
      " " +
      fmt(b.d) +
      " g/L · " +
      t("Removal") +
      " " +
      fmt(b.removal) +
      "% · C0 " +
      fmt(b.c) +
      " mg/L · " +
      ($("mode").selectedIndex ? "Ce " : "Ct ") +
      fmt(b.r) +
      " mg/L · " +
      fmt(b.v) +
      " L · " +
      fmt(b.m) +
      " g" +
      (b.q < 0 ? " · " + t("Check concentration increase") : "");
  } catch (e) {
    $("answer").textContent = t(e.message);
  }
}
$("fields").oninput = compute;
compute();
function clear() {
  scene = null;
  tables = null;
  for (const id of [
    "error",
    "cards",
    "chart",
    "comparison",
    "summary",
    "results",
    "stats",
    "sheet",
    "graphError",
  ])
    $(id).replaceChildren();
  for (const id of ["csv", "xlsx", "png", "svg"]) $(id).disabled = true;
}
function mapping() {
  $("mapping").replaceChildren();
  raw = parse(val("raw"));
  const cols = raw[0].map((v, i) => i + 1 + " " + v);
  const keys = [
    "Sample",
    iso ? "Ce" : "Time",
    "C0",
    ...(iso ? [] : ["Ct"]),
    "Volume",
    "Mass",
    "SD",
  ];
  $("mapping").innerHTML = keys
    .map((k) =>
      field("col" + k, k + (k === "SD" ? " (mg/g, optional)" : ""), [
        "Unmapped",
        ...cols,
      ]),
    )
    .join("");
  for (const k of keys)
    $("col" + k).selectedIndex =
      raw[0].findIndex((h) => h.toLowerCase().trim() === k.toLowerCase()) + 1;
}
function apply() {
  clear();
  check(raw.length && $("mapping").children.length, "Map columns first");
  const index = (k) => $("col" + k).selectedIndex - 1;
  const indices = [...$("mapping").querySelectorAll("select")]
    .map((e) => e.selectedIndex)
    .filter(Boolean);
  check(
    new Set(indices).size === indices.length,
    "Use each mapped column once",
  );
  rows = raw.slice(1).map((row, i) => {
    const read = (k) => num(row[index(k)], k),
      id = i + 2;
    try {
      const b = batch(
        read("C0") * u("C"),
        read(iso ? "Ce" : "Ct") * u("C"),
        read("Volume") * u("V"),
        read("Mass") * u("m"),
      );
      const x = iso ? b.r : read("Time") * u("t");
      check(x >= 0, "Negative time");
      const sigma = index("SD") < 0 ? null : read("SD");
      check(sigma === null || sigma > 0, "SD must be positive");
      return {
        ...b,
        id,
        x,
        sigma,
        label: row[index("Sample")]?.trim() || "Row " + id,
      };
    } catch (e) {
      throw Error("Row " + id + " · " + e.message);
    }
  });
  doseSettings.clear();
  groupsByDose = doseGroups(rows);
  $("dose").innerHTML = options([...groupsByDose.keys()]);
  $("source").textContent = synthetic ? "Synthetic example" : "Local data";
  dirty = false;
  $("editor").open = false;
  points();
  $("source").textContent += synthetic ? "" : " · Run analysis";
}
const doseSettings = new Map();
function rememberSettings() {
  if (dirty) return;
  const inputs = [...document.querySelectorAll("#points input,#params input")];
  doseSettings.set(
    val("dose"),
    new Map(
      inputs.map((el) => [
        el.id,
        el.type === "checkbox" ? el.checked : el.value,
      ]),
    ),
  );
}
let groupsByDose = new Map();
const group = () => groupsByDose.get(+val("dose")) ?? [];
function points() {
  clear();
  $("points").innerHTML = group()
    .map(
      (r) =>
        '<label><input type="checkbox" id="e' +
        r.id +
        '">' +
        r.id +
        " · " +
        esc(r.label) +
        " · " +
        fmt(r.x) +
        " " +
        (iso ? "mg/L" : "h") +
        " · " +
        fmt(r.q) +
        ' mg/g</label><input hidden aria-label="Reason row ' +
        r.id +
        '" placeholder="Exclusion reason" id="why' +
        r.id +
        '">',
    )
    .join("");
  const saved = doseSettings.get(val("dose"));
  for (const el of document.querySelectorAll("#points input,#params input")) {
    const v = saved?.get(el.id);
    if (el.type === "checkbox") el.checked = Boolean(v);
    else el.value = v ?? "";
  }
  for (const r of group()) $("why" + r.id).hidden = !on("e" + r.id);
}
function syncMode() {
  const lin = !iso && on("lin");
  if (!iso) $("Q").disabled = !lin || !on("PFO");
  $("weight").disabled = lin;
  if (lin) $("weight").selectedIndex = 0;
  $("params").closest("details").hidden = lin;
  for (const k of family().slice(2)) $(k).disabled = lin;
  $("hint").textContent = iso
    ? "Use independently established equilibrium measurements."
    : lin
      ? "Linear PFO requires independent Q above all fitted uptake values. Linear PSO requires positive time and uptake."
      : "Fit in hours. Later measurements stay visible.";
}
function setup(eq) {
  iso = eq;
  synthetic = true;
  dirty = true;
  clear();
  $("workspace").hidden = false;
  $("calculator").hidden = true;
  $("heading").textContent = iso
    ? "Equilibrium isotherms"
    : "Adsorption kinetics";
  for (const k of ["iso", "kin", "calc"])
    $(k).classList.toggle("active", k === (iso ? "iso" : "kin"));
  $("raw").value = sample(iso);
  $("file").value = "";
  $("units").innerHTML = unitFields(
    "u",
    iso ? ["C", "V", "m"] : ["t", "C", "V", "m"],
  );
  $("windowBox").hidden = iso;
  $("all").checked = false;
  $("lo").value = 0;
  $("hi").value = 48;
  $("lo").disabled = $("hi").disabled = false;
  $("weight").selectedIndex = 0;

  $("models").innerHTML =
    family()
      .map(
        (name, i) =>
          '<label><input id="' +
          name +
          '" type="checkbox" ' +
          (i < 2 ? "checked" : "") +
          ">" +
          name +
          "</label>",
      )
      .join("") +
    (iso
      ? ""
      : '<label><input id="lin" type="checkbox">Linear only</label>' +
        field("Q", "Linear PFO Q (mg/g)", ""));
  $("params").innerHTML = family()
    .map(
      (name) =>
        "<h3>" +
        name +
        "</h3>" +
        models(1, 1)
          [name].names.map(
            (s, i) =>
              "<p>" +
              s +
              '</p><div class="grid">' +
              ["Start", "Min", "Max"]
                .map((l, j) => field(name + i + j, l, ""))
                .join("") +
              "</div>",
          )
          .join(""),
    )
    .join("");
  $("plot").innerHTML = options([
    iso ? "qe vs Ce" : "qt vs time",
    "Predicted vs observed",
    "Residual vs fitted",
    "Residual vs " + (iso ? "Ce" : "time"),
    "Mean and SD",
    ...(iso ? [] : ["Ct vs time", "C/C0 vs time", "Removal vs time"]),
  ]);
  $("axes").innerHTML =
    ["X title", "Y title", "X min", "X max", "Y min", "Y max"]
      .map((s, i) => field("a" + i, s, ""))
      .join("") +
    [
      "X scale",
      "Y scale",
      "Symbols",
      "Stroke",
      "Legend",
      "Font size",
      "Capacity",
      "Time",
      "Concentration",
    ]
      .map((s, i) =>
        field(
          "a" + (6 + i),
          s,
          [
            ["Linear", "Log"],
            ["Linear", "Log"],
            ["Circle", "Square"],
            [2, 1, 3, 4],
            ["Top", "Bottom"],
            [14, 12, 16, 18],
            Object.keys(units.q),
            Object.keys(units.t),
            Object.keys(units.C),
          ][i],
        ),
      )
      .join("");
  syncMode();
  mapping();
  apply();
  analyze();
}
function analyze() {
  clear();
  check(!dirty, "Apply edited data before fitting.");
  const reasons = {};
  for (const r of group())
    if (on("e" + r.id)) reasons[r.id] = val("why" + r.id);
  const range = !iso && !on("all");
  const data = select(
    rows,
    +val("dose"),
    range ? num(val("lo")) : 0,
    range ? num(val("hi")) : Infinity,
    reasons,
  );
  const used = data.filter((r) => !r.reason),
    X = used.map((r) => r.x),
    Y = used.map((r) => r.q);
  check(
    used.length > 0,
    "No measurements in this range. Review the limits and exclusions.",
  );
  const start = Math.min(...data.map((r) => r.x));
  const lo = Math.min(...X),
    hi = Math.max(...X),
    end = Math.max(...data.map((r) => r.x));
  const M = models(hi, Math.max(...Y)),
    fits = [],
    notes = [];
  const weighted = $("weight").selectedIndex === 1,
    lin = !iso && on("lin");
  check(!lin || !weighted, "Linear fits use unweighted transformed data.");
  const chosen = family().filter((k) => on(k) && !$(k).disabled);
  check(chosen.length, "Select at least one model");
  if (data.some((r) => r.q < 0))
    notes.push("Negative uptake retained. Check mass balance.");
  if (new Set(data.map((r) => [r.x, r.c, r.q].join())).size < data.length)
    notes.push("Duplicate measurements retained. Verify replicates.");
  if (!iso && new Set(data.map((r) => r.c)).size > 1)
    notes.push("Mixed C0 values. Check whether pooling is justified.");
  for (const name of chosen) {
    try {
      if (lin)
        check(
          ["PFO", "PSO"].includes(name),
          "Linear mode supports PFO and PSO only",
        );
      const B = bounds(M[name]).map((b, i) =>
        b.map((v, j) => val(name + i + j).trim() || v),
      );
      const f = lin
        ? linear(name, used, +val("Q"))
        : fit(name, used, B, weighted);
      fits.push(f);
      for (const s of f.warnings) notes.push(name + " · " + s);
    } catch (e) {
      notes.push(name + " · " + e.message);
    }
  }
  check(fits.length, notes.join(" / "));
  const groups = Object.groupBy(used, (r) => [r.x, r.c].join());
  const means = Object.values(groups).map((g) => ({
    x: g[0].x,
    c: g[0].c,
    ...stats(g.map((r) => r.q)),
  }));
  const metrics = [
    "SSE",
    "RMSE",
    "MAE",
    "R2",
    "adjusted",
    "AIC",
    "AICc",
    "BIC",
  ];
  const comparison = [
    ["Model", ...metrics],
    ...fits.map((f) => [f.name, ...metrics.map((k) => f.m[k] ?? null)]),
  ];
  const parameters = [
    [
      "Model",
      "Parameter",
      "Estimate",
      "95% low",
      "95% high",
      "Start",
      "Min",
      "Max",
    ],
    ...fits.flatMap((f) =>
      f.a.map((v, i) => [
        f.name,
        f.M.names[i],
        v,
        ...(f.ci?.[i] || [null, null]),
        ...(f.B?.[i] || [null, null, null]),
      ]),
    ),
  ];
  const rep = [
    [xname(), "C0 mg/L", "n", "Mean mg/g", "SD mg/g", "RSD %", "SE mg/g"],
    ...means.map(Object.values),
  ];
  const grid = [
    ...new Set([
      ...Array.from(
        { length: 201 },
        (_, i) => start + (end - start) * (i / 200),
      ),
      ...data.map((r) => r.x),
      lo,
      hi,
    ]),
  ].sort((a, b) => a - b);
  const curves = [
    [xname(), "Region", ...fits.map((f) => f.name + " mg/g")],
    ...grid.map((x) => [
      x,
      x < lo || x > hi ? "Extrapolation" : "Fit",
      ...fits.map((f) =>
        x === 0 && f.name === "Temkin" ? null : num(f.predict(x)),
      ),
    ]),
  ];
  const record = [
    ["Setting", "Value"],
    ["Dataset", synthetic ? "Synthetic example" : "Local data"],
    ["Study", iso ? "Equilibrium isotherms" : "Adsorption kinetics"],
    ["Dose g/L", +val("dose")],
    ["Requested h", range ? val("lo") + " to " + val("hi") : "All"],
    ["Observed fit " + xname(), lo + " to " + hi],
    ["Included", used.length],
    [
      "Solver",
      lin
        ? "Linear OLS, PFO input Q " + val("Q")
        : "Scaled multistart LM, 250 iterations per start",
    ],
    ["Weight", val("weight")],
    ["Models", chosen.join(", ")],
    ...fits.map((f) => [f.name, f.M.eq]),
    ...data.filter((r) => r.reason).map((r) => ["Row " + r.id, r.reason]),
    ...notes.map((s) => ["Warning", s]),
  ];
  tables = {
    Comparison: comparison,
    Parameters: parameters,
    Processed: [
      [
        "Row",
        "Sample",
        xname(),
        "C0 mg/L",
        "Ct or Ce mg/L",
        "L",
        "g",
        "g/L",
        "q mg/g",
        "C/C0",
        "Removal %",
        "SD mg/g",
        "Exclusion",
      ],
      ...data.map((r) => [
        r.id,
        r.label,
        r.x,
        r.c,
        r.r,
        r.v,
        r.m,
        r.d,
        r.q,
        r.ratio,
        r.removal,
        r.sigma,
        r.reason,
      ]),
    ],
    Replicates: rep,
    Residuals: [
      [
        "Model",
        "Row",
        xname(),
        "Observed mg/g",
        "Predicted mg/g",
        "Residual mg/g",
      ],
      ...fits.flatMap((f) =>
        used.map((r, i) => [
          f.name,
          r.id,
          r.x,
          r.q,
          f.pred[i],
          r.q - f.pred[i],
        ]),
      ),
    ],
    Curves: curves,
    Summary: record,
  };
  $("cards").innerHTML = [
    ["Measurements", data.length],
    ["Used in fit", used.length],
    ["Fit span " + (iso ? "mg/L" : "h"), fmt(lo) + " to " + fmt(hi)],
    ["Models", fits.length],
  ]
    .map(([k, v]) => "<div>" + k + "<b>" + v + "</b></div>")
    .join("");
  $("comparison").innerHTML =
    table(comparison) +
    notes.map((s) => '<p class="warning">' + esc(s) + "</p>").join("");
  $("summary").innerHTML = table(record);
  for (const row of $("summary").querySelectorAll("tr")) {
    const key = row.cells[0].textContent;
    if (key.startsWith("Row ") && Object.hasOwn(reasons, key.slice(4)))
      row.cells[1].setAttribute("data-verbatim", "");
  }
  $("stats").innerHTML = table(rep);
  $("results").innerHTML =
    fits.map((f) => "<p>" + f.name + " · " + f.M.eq + "</p>").join("") +
    table(parameters);
  $("sheet").innerHTML = options(Object.keys(tables));
  $("csv").disabled = $("xlsx").disabled = false;
  $("source").textContent = synthetic ? "Synthetic example" : "Local data";
  scene = { iso, data, used, means, fits, lo, hi, grid };
  render();
}
function render() {
  if (!scene) return;
  $("chart").replaceChildren();
  $("graphError").textContent = "";
  $("svg").disabled = $("png").disabled = true;
  try {
    $("chart").innerHTML = draw(
      scene,
      $("plot").selectedIndex,
      Array.from({ length: 15 }, (_, i) => val("a" + i)),
      document.body.classList.contains("dark"),
      $("chart").clientWidth < 540,
    );
    $("svg").disabled = $("png").disabled = false;
  } catch (e) {
    $("graphError").textContent = e.message;
    translate($("figure"));
  }
}
$("workspace").oninput = (e) => {
  const t = e.target;
  if (t.closest("#axes") || t.id === "plot") {
    if (t.id === "plot" || ["a12", "a13", "a14"].includes(t.id))
      for (let i = 0; i < (t.id === "plot" ? 8 : 6); i++)
        $("a" + i).value = i < 6 ? "" : "Linear";
    render();
    return;
  }
  if (t.id === "sheet") return;
  clear();
  if (t.closest("#editor")) {
    dirty = true;
    synthetic = false;
    $("source").textContent = "Pending edits";
  }
  if (t.id === "raw") $("mapping").replaceChildren();
  if (t.id === "dose") points();
  if (t.closest("#points,#params")) rememberSettings();
  if (t.id === "lin" || t.id === "PFO") syncMode();
  if (!dirty) $("source").textContent = "Settings changed · Run analysis";
  if (t.id === "all") $("lo").disabled = $("hi").disabled = on("all");
  if (t.closest("#points") && t.type === "checkbox")
    $("why" + t.id.slice(1)).hidden = !t.checked;
  translate($("source").parentElement);
  if (t.id === "dose" || t.id === "lin" || t.id === "PFO")
    translate(document.querySelector("aside"));
};
$("map").onclick = guard(mapping);
$("apply").onclick = guard(apply);
$("file").onchange = guard(async () => {
  const file = $("file").files[0];
  if (file) {
    clear();
    dirty = true;
    $("mapping").replaceChildren();
    const text = await load(file);
    if (file !== $("file").files[0]) return;
    clear();
    dirty = true;
    synthetic = false;
    $("raw").value = text;
    mapping();
  }
});
$("download").onclick = () => save("synthetic.csv", sample(iso));
$("template").onclick = () => save("template.csv", sample(iso).split("\r")[0]);
$("fit").onclick = guard(analyze);
$("example").onclick = guard(() => {
  if (
    synthetic ||
    confirm(t("Replace the current data with a synthetic example?"))
  )
    setup(iso);
});
for (const id of ["kin", "iso"])
  $(id).onclick = guard(() => {
    if (id === (iso ? "iso" : "kin")) {
      $("calculator").hidden = true;
      $("workspace").hidden = false;
      $(id).classList.add("active");
      $("calc").classList.remove("active");
    } else if (
      synthetic ||
      confirm(t("Replace the current data with a synthetic example?"))
    )
      setup(id === "iso");
  });
$("calc").onclick = () => {
  $("calculator").hidden = false;
  $("workspace").hidden = true;
  for (const id of ["kin", "iso", "calc"])
    $(id).classList.toggle("active", id === "calc");
};
$("theme").onclick = () => {
  $("theme").textContent = document.body.classList.toggle("dark")
    ? "Light theme"
    : "Dark theme";
  translate(document.querySelector("header"));
  render();
};
$("language").onchange = () => {
  setLanguage(val("language"));
  compute();
  render();
};
$("csv").onclick = guard(() =>
  save(val("sheet") + ".csv", csv(tables[val("sheet")])),
);
$("xlsx").onclick = guard(async () =>
  save("analysis.xlsx", await workbook(tables)),
);
for (const id of ["svg", "png"])
  $(id).onclick = guard(async () =>
    save("figure." + id, await imageFile($("chart").firstChild, id)),
  );
new ResizeObserver((entries) => {
  if (scene && entries[0].contentRect.width) render();
}).observe($("chart"));
guard(() => setup(false))();
