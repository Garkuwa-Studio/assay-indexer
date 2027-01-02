import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { compare, type Comparable } from "../src/guard.js";

// The published board files, committed in this repo, are the recorded data.
const dir = join(import.meta.dirname, "../data/snapshots");
const boards = readdirSync(dir)
  .filter((f) => /^board-2026-1[0-2]-\d{2}\.json$/.test(f) && f !== "board-2026-10-12.json")
  .sort()
  .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")) as Comparable);
const last = boards.at(-1)!;
const withSummary = (o: Partial<Comparable["summary"]>): Comparable => ({
  ...last,
  summary: { ...last.summary, ...o },
});

describe("publish limits", () => {
  it("would have published every past workflow snapshot", () => {
    expect(boards).toHaveLength(12);
    for (let i = 1; i < boards.length; i++)
      expect(compare(boards[i - 1]!, boards[i]!)).toEqual({ blocked: [], notes: [] });
  });
  it("blocks a run that stopped listing assets early", () => {
    const r = compare(last, withSummary({ assets_with_toml_link: 250_000 }));
    expect(r.blocked).toEqual([
      "assets with a toml link fell 17.7% (303804 to 250000, limit 5.0%)",
    ]);
  });
  it("blocks a run that could not read issuer files", () => {
    const r = compare(last, withSummary({ assets_listed: 60_000, self_declared_anchored: 9_000 }));
    expect(r.blocked).toHaveLength(2);
  });
  it("blocks missing holder counts", () => {
    expect(compare(last, { ...last, holders_source: null }).blocked[0]).toContain("holder counts");
  });
  it("blocks a board made of different assets, even at the same size", () => {
    const assets = last.assets.map((a, i) => (i % 3 === 0 ? { id: `X${i}` } : a));
    expect(compare(last, { ...last, assets }).blocked[0]).toContain("previous board assets");
  });
  it("notes a large rise without blocking it", () => {
    const r = compare(last, withSummary({ self_declared_anchored: 40_000 }));
    expect(r.blocked).toEqual([]);
    expect(r.notes[0]).toContain("self-declared anchored rose 87.8%");
  });
});
