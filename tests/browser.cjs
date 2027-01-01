const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { pathToFileURL } = require("node:url");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const delay = require("node:timers/promises").setTimeout;
const root = path.resolve(__dirname, "..");
const prefix = "/adsorption-modeling-toolkit/";
const types = {
  "index.html": "text/html",
  "style.css": "text/css",
  "bundle.js": "text/javascript",
  "core.js": "text/javascript",
  "words.js": "text/javascript",
};
const server = http.createServer((req, res) => {
  const file = req.url.slice(prefix.length) || "index.html";
  if (!req.url.startsWith(prefix) || !Object.hasOwn(types, file))
    return res.writeHead(404).end();
  res.writeHead(200, { "Content-Type": types[file] + "; charset=utf-8" });
  res.end(fs.readFileSync(path.join(root, file)));
});

async function exercise(lang) {
  window.confirm = () => true;
  const get = (id) => document.getElementById(id);
  const assert = (ok, label) => {
    if (!ok)
      throw Error(
        label +
          " " +
          get("error").textContent +
          " " +
          get("graphError").textContent,
      );
  };
  function fill(id, v) {
    get(id).value = v;
    get(id).dispatchEvent(new Event("input", { bubbles: true }));
  }
  const click = (id) => get(id).click();
  assert(
    !get("csv").disabled &&
      get("cards").textContent.includes("26") &&
      get("chart").textContent.includes("Extrapolation"),
    "initial",
  );
  assert(document.documentElement.scrollWidth <= innerWidth, "page width");
  assert(
    get("chart").scrollWidth <= get("chart").clientWidth &&
      get("chart").textContent.includes("144"),
    "full time span",
  );
  const ratio =
    get("chart").firstChild.viewBox.baseVal.height /
    get("chart").firstChild.viewBox.baseVal.width;
  assert(
    [...document.querySelectorAll("input,select,textarea")].every(
      (e) => e.labels.length || e.getAttribute("aria-label"),
    ),
    "labels",
  );
  let blob;
  const make = URL.createObjectURL.bind(URL);
  URL.createObjectURL = (data) => {
    blob = data;
    return make(data);
  };
  HTMLAnchorElement.prototype.click = () => {};
  click("csv");
  assert((await blob.text()).includes("PSO"), "csv");
  click("xlsx");
  for (let i = 0; i < 60 && blob.type.startsWith("text"); i++)
    await new Promise((r) => setTimeout(r, 30));
  assert((await blob.arrayBuffer()).byteLength > 2500, "workbook");
  click("png");
  for (let i = 0; i < 60 && blob.type !== "image/png"; i++)
    await new Promise((r) => setTimeout(r, 30));
  assert(blob.type === "image/png", "png");
  const bmp = await createImageBitmap(blob);
  assert(
    bmp.width === 3200 && bmp.height === Math.round(3200 * ratio),
    "PNG aspect ratio",
  );
  bmp.close();
  for (const o of get("plot").options) {
    fill("plot", o.value);
    assert(!get("svg").disabled, o.value);
  }
  fill("hi", "-1");
  assert(get("csv").disabled, "stale export");
  click("fit");
  assert(get("error").textContent, "bad range");
  fill("hi", 48);
  click("e3");
  click("fit");
  assert(get("error").textContent.includes("reason"), "reason");
  fill("why3", "Synthetic exclusion");
  click("fit");
  assert(!get("csv").disabled, "refit");
  fill("PFO00", 13);
  fill("dose", "2");
  assert(!get("PFO00").value && !get("e3"), "separate dose settings");
  fill("dose", "1");
  assert(
    get("e3").checked &&
      get("why3").value === "Synthetic exclusion" &&
      get("PFO00").value === "13",
    "dose restoration",
  );
  click("fit");
  fill("sheet", "Processed");
  click("csv");
  assert(
    (await blob.text()).includes("Synthetic exclusion"),
    "recorded exclusion",
  );
  fill("lo", 60);
  fill("hi", 65);
  click("fit");
  assert(
    get("error").textContent.includes("No measurements") && get("csv").disabled,
    "empty time range",
  );
  click("example");
  assert(get("Q").disabled, "nonlinear controls");
  click("lin");
  assert(
    !get("Q").disabled && get("weight").disabled && get("Elovich").disabled,
    "linear controls",
  );
  fill("Q", 15);
  fill("lo", 0.5);
  click("fit");
  assert(
    get("comparison").textContent.includes("PFO linear") &&
      get("comparison").textContent.includes("PSO linear"),
    "linear fits",
  );
  click("example");
  fill("a6", "Log");
  assert(
    get("svg").disabled && get("graphError").textContent.includes("positive"),
    "log zero warning",
  );
  fill("a6", "Linear");
  fill("a2", "1");
  fill("a0", "Hours");
  fill("a13", "min");
  assert(
    !get("a2").value &&
      !get("a0").value &&
      get("chart").textContent.includes("Time (min)"),
    "display conversion",
  );
  fill("raw", "Sample,Time,C0,Ct,Volume,Mass\nA,1,30,,100,100");
  click("map");
  click("apply");
  assert(get("error").textContent.includes("Row 2"), "missing");
  click("example");
  click("iso");
  assert(get("comparison").textContent.includes("Langmuir"), "iso");
  fill("a6", "Log");
  fill("a7", "Log");
  assert(!get("svg").disabled, "positive log scales");
  click("svg");
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert((await blob.text()).includes("Langmuir"), "SVG output");
  click("calc");
  assert(get("answer").textContent.includes("12 mg/g"), "mass balance");
  click("kin");
  click("example");
  if (lang) click("theme");
  function language(code) {
    get("language").value = code;
    get("language").dispatchEvent(new Event("change"));
  }
  assert(
    document.documentElement.lang === "en" && get("language").value === "en",
    "English default",
  );
  for (const [code, title, axis, run, invalid, dose, eq, missing] of [
    [
      "id",
      "Kinetika adsorpsi",
      "Waktu (h)",
      "Jalankan analisis",
      "Rentang fitting tidak valid",
      "Dosis",
      "Isoterm kesetimbangan",
      "Baris 2",
    ],
    [
      "zh-Hant",
      "吸附動力學",
      "時間 (h)",
      "執行分析",
      "擬合範圍無效",
      "劑量",
      "平衡吸附等溫線",
      "列 2",
    ],
    [
      "en",
      "Adsorption kinetics",
      "Time (h)",
      "Run analysis",
      "Invalid fitting interval",
      "Dose",
      "Equilibrium isotherms",
      "Row 2",
    ],
  ]) {
    const raw = get("raw").value;
    click("csv");
    const baseline = await blob.text();
    language(code);
    assert(
      document.documentElement.lang === code &&
        get("heading").textContent === title &&
        get("fit").textContent === run,
      code + " labels",
    );
    assert(
      get("chart").textContent.includes(axis) && get("raw").value === raw,
      code + " axis or data",
    );
    assert(
      document.documentElement.scrollWidth <= innerWidth &&
        get("chart").scrollWidth <= get("chart").clientWidth,
      code + " width",
    );
    click("svg");
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert((await blob.text()).includes(axis), code + " SVG");
    click("fit");
    click("csv");
    assert((await blob.text()) === baseline, code + " numerical CSV");
    fill("hi", "-1");
    click("fit");
    assert(
      get("error").textContent === invalid && get("xlsx").disabled,
      code + " invalid range",
    );
    language("en");
    assert(
      get("error").textContent === "Invalid fitting interval" &&
        get("csv").disabled,
      "translate existing error",
    );
    language(code);
    fill("hi", 48);
    click("e3");
    fill("why3", "Warning");
    click("fit");
    language("id");
    language(code);
    assert(
      get("summary").textContent.includes("Warning") &&
        get("e3").checked &&
        get("why3").value === "Warning" &&
        !get("csv").disabled,
      code + " reason",
    );
    fill("raw", "Sample,Time,C0,Ct,Volume,Mass\nTime,1,30,,100,100");
    click("map");
    click("apply");
    assert(get("error").textContent.includes(missing), code + " missing");
    fill(
      "raw",
      "Sample,Time,C0,Ct,Volume,Mass\nTime,0,30,30,100,100\nDose,1,30,28,100,100\nMass,2,30,27,100,100\nWarning,4,30,26,100,100",
    );
    click("map");
    click("apply");
    click("fit");
    assert(
      get("points").textContent.includes("Dose") && !get("csv").disabled,
      code + " imported labels",
    );
    fill("a0", "Time");
    language("zh-Hant");
    language(code);
    assert(
      get("chart").textContent.includes("Time") && get("a0").value === "Time",
      code + " custom title",
    );
    fill("sheet", "Processed");
    click("csv");
    assert((await blob.text()).includes("Warning"), code + " sample name");
    fill(
      "raw",
      "Sample,Time,C0,Ct,Volume,Mass\nA,1,10,9,100,30\nB,2,10,8,350,105\nC,2,10,8,700,210\nD,3,10,7,100,30\nE,4,10,6,100,30.000001",
    );
    click("map");
    click("apply");
    assert(
      get("dose").options.length === 2 &&
        get("dose").value === "0.3" &&
        get("points").querySelectorAll("label").length === 4,
      code + " dose groups",
    );
    click("PFO");
    click("PSO");
    click("Weber-Morris");
    click("fit");
    assert(
      !get("csv").disabled &&
        get("stats").querySelectorAll("tr")[2].cells[2].textContent === "2",
      code + " pooled replicates",
    );
    fill("sheet", "Processed");
    click("csv");
    const processed = (await blob.text()).trim().split(/\r?\n/);
    assert(
      processed.length === 5 &&
        processed[2].split(",")[7] === "0.29999999999999993",
      code + " raw dose preserved",
    );
    click("example");
    click("iso");
    assert(
      get("heading").textContent === eq &&
        get("comparison").textContent.includes("Langmuir"),
      code + " isotherm",
    );
    fill(
      "raw",
      "Sample,Ce,C0,Volume,Mass\nA,1,2,100,1000\nB,2,3,100,1000\nC,3,4,100,1000",
    );
    click("map");
    click("apply");
    click("Langmuir");
    click("Freundlich");
    click("Henry");
    click("fit");
    const comparison = get("comparison").querySelectorAll("tr")[1].cells;
    const unavailable = {
      en: "N/A",
      id: "Tidak tersedia",
      "zh-Hant": "不適用",
    }[code];
    assert(
      [4, 5].every((i) => comparison[i].textContent === unavailable),
      code + " constant response R2",
    );
    click("csv");
    const exported = (await blob.text()).split(/\r?\n/)[1].split(",");
    assert(
      exported[0] === "Henry" &&
        exported[4] === "" &&
        exported[5] === "" &&
        Math.abs(+exported[1] - 3 / 700) < 1e-12,
      code + " constant response CSV",
    );
    click("calc");
    fill("c", 30);
    assert(
      get("answer").textContent.includes("12 mg/g") &&
        get("answer").textContent.includes(dose),
      code + " calculator",
    );
    click("kin");
    click("example");
  }
  return "en, id, zh-Hant passed";
}
async function main() {
  const profile = fs.mkdtempSync(
    path.join(require("node:os").tmpdir(), "adsorb-browser-"),
  );
  const browser =
    process.env.BROWSER_EXE ||
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  if (!fs.existsSync(browser))
    throw Error("Set BROWSER_EXE to a Chromium browser executable.");
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const child = spawn(
    browser,
    [
      "--headless=new",
      "--disable-background-networking",
      "--no-first-run",
      "--user-data-dir=" + profile,
      "--remote-debugging-port=0",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  let ws;
  try {
    const portFile = path.join(profile, "DevToolsActivePort");
    for (let i = 0; i < 100 && !fs.existsSync(portFile); i++) await delay(100);
    const port = parseInt(fs.readFileSync(portFile, "utf8"));
    const pages = await (
      await fetch("http://127.0.0.1:" + port + "/json/list")
    ).json();
    ws = new WebSocket(
      pages.find((page) => page.type === "page").webSocketDebuggerUrl,
    );
    await once(ws, "open");
    let id = 0;
    const errors = [];
    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        ws.onmessage = (e) => {
          const m = JSON.parse(e.data);
          if (m.method === "Runtime.exceptionThrown")
            errors.push(m.params.exceptionDetails.text);
          if (
            m.method === "Network.requestWillBeSent" &&
            !/^(blob:|file:|http:\/\/127\.0\.0\.1:)/.test(m.params.request.url)
          )
            errors.push(m.params.request.url);
          if (m.id === id)
            m.error ? reject(Error(m.error.message)) : resolve(m.result);
        };
        ws.send(JSON.stringify({ id: ++id, method, params }));
      });
    }
    await send("Runtime.enable");
    await send("Network.enable");
    for (const url of [
      pathToFileURL(path.join(root, "index.html")).href,
      "http://127.0.0.1:" + server.address().port + prefix,
    ]) {
      for (const width of [1280, 900, 375, 320])
        for (const lang of [width === 375 ? 1 : 0]) {
          await send("Emulation.setDeviceMetricsOverride", {
            width,
            height: 900,
            deviceScaleFactor: 1,
            mobile: false,
          });
          await send("Page.navigate", { url });
          await delay(300);
          const r = await send("Runtime.evaluate", {
            expression: "(" + exercise + ")(" + lang + ")",
            awaitPromise: true,
            returnByValue: true,
          });
          if (r.exceptionDetails)
            throw Error(r.exceptionDetails.exception.description);
          console.log(url.split(":")[0], width, r.result.value);
          if (
            process.argv.includes("--preview") &&
            [1280, 375].includes(width) &&
            url.startsWith("http")
          ) {
            for (const code of ["en", width === 375 ? "zh-Hant" : "id"]) {
              await send("Runtime.evaluate", {
                expression:
                  "document.getElementById('language').value='" +
                  code +
                  "';document.getElementById('language').dispatchEvent(new Event('change'))",
              });
              await delay(100);
              const size = (await send("Page.getLayoutMetrics")).cssContentSize;
              const shot = await send("Page.captureScreenshot", {
                captureBeyondViewport: true,
                clip: {
                  x: 0,
                  y: 0,
                  width,
                  height: Math.min(width === 375 ? 1880 : 1320, size.height),
                  scale: 1,
                },
              });
              fs.writeFileSync(
                path.join(
                  root,
                  "docs/preview-" +
                    width +
                    (code === "en" ? "" : "-" + code) +
                    ".png",
                ),
                Buffer.from(shot.data, "base64"),
              );
            }
          }
        }
    }
    if (errors.length) throw Error(errors.join(","));
  } finally {
    server.close();
    if (ws?.readyState === 1) {
      ws.send(JSON.stringify({ id: 10000, method: "Browser.close" }));
      await delay(500);
      ws.close();
    }
    if (child.exitCode === null) child.kill();
    fs.rmSync(profile, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 200,
    });
  }
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
