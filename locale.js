import dictionary from "./translations.json" with { type: "json" };
let locale = "en";
export function t(s) {
  if (locale === "en") return s;
  const pair = dictionary[s];
  if (Array.isArray(pair)) return pair[locale === "id" ? 0 : 1];
  for (const sep of [" / ", " · "])
    if (s.includes(sep)) return s.split(sep).map(t).join(sep);
  const range = s.match(/^([+\-.\deE]+) to ([+\-.\deE]+)$/);
  if (range)
    return range[1] + (locale === "id" ? " sampai " : " 至 ") + range[2];
  for (const pre of [
    "Row",
    "Reason row",
    "Give a reason for excluding row",
    "Invalid guess or bounds for",
    "Linear OLS, PFO input Q",
    "Mean",
  ]) {
    if (s.startsWith(pre + " "))
      return t(pre) + " " + t(s.slice(pre.length + 1));
  }
  for (const end of ["missing or invalid", "outside numeric range"]) {
    if (s.endsWith(" " + end))
      return t(s.slice(0, -end.length - 1)) + " " + t(end);
  }
  const i = s.indexOf(" (");
  if (i > 0) return t(s.slice(0, i)) + s.slice(i);
  return s;
}

// Keep the English label for each node. Never translate input values, sample
// names, user reasons, custom axis titles or imported column names.
const original = new WeakMap();
export function translate(root = document.body) {
  const iter = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = iter.nextNode(); node; node = iter.nextNode()) {
    const el = node.parentElement;
    if (
      !node.data.trim() ||
      el.closest("svg,textarea,script,#points,[data-verbatim],#language")
    )
      continue;
    if (el.matches("#mapping option") && el.index !== 0) continue;
    if (!original.has(node)) {
      original.set(node, node.data);
      if (el.tagName === "OPTION" && !el.hasAttribute("value"))
        el.value = el.textContent;
    }
    const raw = original.get(node),
      key = raw.trim().replace(/\s+/g, " ");
    const next = locale === "en" ? raw : raw.replace(raw.trim(), t(key));
    if (node.data !== next) node.data = next;
  }
  for (const el of root.querySelectorAll("[aria-label],[placeholder]")) {
    for (const attr of ["aria-label", "placeholder"]) {
      const a = el.getAttributeNode(attr);
      if (!a) continue;
      if (!original.has(a)) original.set(a, a.value);
      a.value = t(original.get(a));
    }
  }
}
export function setLanguage(code) {
  locale = code;
  document.documentElement.lang = code;
  document.title = "AdsorbLab | " + t("Environmental lab tools");
  translate();
}
