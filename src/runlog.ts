/**
 * Add one row to docs/RUN-LOG.md, newest first:
 *   node src/runlog.ts docs/RUN-LOG.md   (the row comes from the environment)
 * No imports from this repo or node_modules: it must work when the install
 * step is what failed.
 */
import { readFileSync, writeFileSync } from "node:fs";

export interface Run {
  start: string; // ISO
  end: string; // ISO
  ledgers: string; // "start–end", or ""
  result: string;
  event: string; // GitHub event name
  attempt: number;
  url: string;
}

const DIVIDER = /^\|(?:\s*:?-+:?\s*\|)+\s*$/;
const cell = (s: string) => s.replace(/\s+/g, " ").replaceAll("|", "\\|").trim() || "unknown";
const time = (iso: string) => (iso ? `${iso.slice(0, 10)} ${iso.slice(11, 16)}` : "");

/** A re-run is started by a person, even when GitHub still calls it a scheduled run. */
export const startedBy = (event: string, attempt: number) =>
  event === "schedule" && attempt === 1 ? "schedule" : "hand";

export function row(r: Run): string {
  const cells = [
    r.start.slice(0, 10),
    time(r.start),
    time(r.end),
    r.ledgers,
    r.result,
    startedBy(r.event, r.attempt),
  ].map(cell);
  return `| ${cells.join(" | ")} | [run](${r.url}) |`;
}

export function addRow(md: string, r: Run): string {
  const lines = md.split("\n");
  const i = lines.findIndex((l) => DIVIDER.test(l));
  if (i < 0) throw new Error("no table in the run log");
  lines.splice(i + 1, 0, row(r));
  return lines.join("\n");
}

function main() {
  const file = process.argv[2];
  if (!file) throw new Error("usage: runlog.ts <file>");
  const e = process.env;
  const run: Run = {
    start: e.RUN_START ?? "",
    end: e.RUN_END ?? "",
    ledgers: e.RUN_LEDGERS ?? "",
    result: e.RUN_RESULT ?? "",
    event: e.RUN_EVENT ?? "",
    attempt: Number(e.RUN_ATTEMPT ?? 1),
    url: e.RUN_URL ?? "",
  };
  writeFileSync(file, addRow(readFileSync(file, "utf8"), run));
}

if (import.meta.url === `file://${process.argv[1]}`) main();
