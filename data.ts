import Papa from "papaparse";
import write from "write-excel-file/browser";
import { readSheet } from "read-excel-file/browser";
type Table = (string | number | null)[][];
export function parse(text: string) {
  const { data, errors } = Papa.parse<string[]>(text.replace(/(\r?\n)$/, ""), {
    delimitersToGuess: [",", "\t", ";"],
  });
  if (
    errors.length ||
    data.length < 2 ||
    data.length > 1001 ||
    data[0].length > 64 ||
    data.some((row) => row.length !== data[0].length)
  )
    throw Error(
      "Use a header and 1 to 1000 complete rows with equal column counts (64 columns maximum).",
    );
  return data;
}
export function csv(data: Table) {
  return Papa.unparse(
    data.map((row) =>
      row.map((v) =>
        typeof v === "string" &&
        /^[\s]*[=+@-]/.test(v) &&
        !Number.isFinite(Number(v))
          ? "'" + v
          : v,
      ),
    ),
  );
}
export function workbook(tables: Record<string, Table>) {
  return write(
    Object.entries(tables).map(([sheet, data]) => ({
      sheet,
      data,
      stickyRowsCount: 1,
      columns: data[0].map(() => ({ width: 21 })),
    })),
  ).toBlob();
}
export async function load(file: File) {
  if (file.size > 2000000) throw Error("Maximum file size is 2 MB.");
  if (!/\.xlsx$/i.test(file.name)) return file.text();
  const rows = await readSheet(file, 1);
  if (
    rows.some((row) =>
      row.some((v) => v instanceof Date || typeof v === "boolean"),
    )
  )
    throw Error("Use plain numbers and text only.");
  return Papa.unparse(rows);
}
export function sample(iso: boolean) {
  const data: Table = [
    [
      "Sample",
      iso ? "Ce" : "Time",
      "C0",
      iso ? "Volume" : "Ct",
      iso ? "Mass" : "Volume",
      ...(iso ? [] : ["Mass"]),
    ],
  ];
  for (const dose of [1, 2])
    for (const x of iso
      ? [0.1, 0.25, 0.5, 1, 2, 4, 6, 10, 15, 20, 30, 45]
      : [0, 0.5, 1, 2, 4, 6, 8, 12, 18, 24, 32, 40, 48, 72, 96, 120, 144]) {
      const q =
        (iso
          ? (16 * x) / (4 + x)
          : 12 * (1 - Math.exp(-0.13 * x)) + 0.32 * Math.sin(x)) *
        dose ** -0.25;
      for (const repeat of [1, 2]) {
        const y = +(q * (repeat === 1 ? 0.985 : 1.015)).toFixed(5);
        const label = "Synthetic " + dose + " R" + repeat;
        data.push(
          iso
            ? [label, x, +(x + y * dose).toFixed(6), 100, 100 * dose]
            : [label, x, 30, +(30 - y * dose).toFixed(6), 100, 100 * dose],
        );
      }
    }
  return csv(data);
}
