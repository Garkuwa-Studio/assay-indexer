/**
 * Compare a new board file with the last published one before publishing:
 *   tsx src/guard.ts <previous board.json> <new board.json>
 * Exit 1 when a limit is passed, so the workflow keeps the last good snapshot.
 */
import { appendFileSync, readFileSync } from "node:fs";
import type { boardFile } from "./snapshot.js";

type Full = ReturnType<typeof boardFile>;
/** The parts compared, so board files written before newer fields existed still work. */
export interface Comparable {
  summary: Pick<
    Full["summary"],
    | "assets_with_toml_link"
    | "assets_listed"
    | "self_declared_anchored"
    | "assets_checked"
    | "with_working_link"
  >;
  holders_source: { assets: number } | null;
  assets: { id: string }[];
}

/**
 * Largest fall allowed, as a share of the previous value. Set from the 12
 * snapshots of 2026-10-13 to 2026-12-28; the worst fall between two of them is
 * beside each limit. See docs/methodology.md.
 */
const MEASURES: { name: string; maxFall: number; of: (b: Comparable) => number }[] = [
  // Never fell: read from Horizon, no issuer website involved.
  { name: "assets with a toml link", maxFall: 0.05, of: (b) => b.summary.assets_with_toml_link },
  // Never fell: one source, stellar.expert.
  { name: "assets with holder counts", maxFall: 0.1, of: (b) => b.holders_source?.assets ?? 0 },
  // 22.5%
  { name: "assets listed in their toml", maxFall: 0.4, of: (b) => b.summary.assets_listed },
  // 16.1%
  { name: "self-declared anchored", maxFall: 0.35, of: (b) => b.summary.self_declared_anchored },
  // 5.0%
  { name: "board assets", maxFall: 0.15, of: (b) => b.summary.assets_checked },
  // 5.6%
  { name: "working reserve links", maxFall: 0.3, of: (b) => b.summary.with_working_link },
];
/** Share of the previous board's assets that must still be there. Worst seen: 89.7%. */
const MIN_KEPT = 0.8;
/** Rises are noted, not blocked: one issuer can create many assets. Largest seen: 32.2%. */
const NOTE_RISE = 0.35;

const pct = (x: number) => `${(Math.abs(x) * 100).toFixed(1)}%`;

export function compare(
  prev: Comparable,
  next: Comparable,
): { blocked: string[]; notes: string[] } {
  const blocked: string[] = [];
  const notes: string[] = [];
  for (const m of MEASURES) {
    const a = m.of(prev);
    const b = m.of(next);
    if (!Number.isFinite(b)) {
      blocked.push(`${m.name}: no figure in the new snapshot`);
      continue;
    }
    if (!(a > 0)) continue; // nothing to compare with
    const change = b / a - 1;
    if (change < -m.maxFall)
      blocked.push(`${m.name} fell ${pct(change)} (${a} to ${b}, limit ${pct(m.maxFall)})`);
    else if (change > NOTE_RISE) notes.push(`${m.name} rose ${pct(change)} (${a} to ${b})`);
  }
  if (prev.assets.length) {
    const ids = new Set(next.assets.map((x) => x.id));
    const kept = prev.assets.filter((x) => ids.has(x.id)).length / prev.assets.length;
    if (kept < MIN_KEPT)
      blocked.push(
        `only ${pct(kept)} of the previous board assets remain (limit ${pct(MIN_KEPT)})`,
      );
  }
  return { blocked, notes };
}

function main() {
  const [prevFile, nextFile] = process.argv.slice(2);
  if (!prevFile || !nextFile) throw new Error("usage: guard.ts <previous board> <new board>");
  const read = (f: string) => JSON.parse(readFileSync(f, "utf8")) as Comparable;
  const { blocked, notes } = compare(read(prevFile), read(nextFile));
  const accepted = process.env.ACCEPT_CHANGE === "true";
  const out = (k: string, v: string) => {
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
  };
  out("blocked", accepted ? "" : blocked.join("; "));
  out(
    "notes",
    [...(accepted ? blocked.map((b) => `accepted by hand: ${b}`) : []), ...notes].join("; "),
  );
  for (const n of notes) console.log(`note: ${n}`);
  for (const b of blocked) console.log(`${accepted ? "accepted by hand" : "limit passed"}: ${b}`);
  if (!blocked.length) console.log("within limits");
  else if (!accepted) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
