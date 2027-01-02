import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { addRow, row, startedBy, type Run } from "../src/runlog.js";

const run: Run = {
  start: "2027-01-05T09:12:30Z",
  end: "2027-01-05T10:20:01Z",
  ledgers: "1–2",
  result: "published",
  event: "schedule",
  attempt: 1,
  url: "https://example.org/run/1",
};

describe("run log", () => {
  it("writes one row per run", () => {
    expect(row(run)).toBe(
      "| 2027-01-05 | 2027-01-05 09:12 | 2027-01-05 10:20 | 1–2 | published | schedule | [run](https://example.org/run/1) |",
    );
  });
  it("counts a re-run of a scheduled run as started by hand", () => {
    expect(startedBy("schedule", 1)).toBe("schedule");
    expect(startedBy("schedule", 2)).toBe("hand");
    expect(startedBy("workflow_dispatch", 1)).toBe("hand");
  });
  it("keeps the table intact: no raw pipes or newlines, unknown for blanks", () => {
    expect(row({ ...run, ledgers: "", result: "a|b\nc" })).toContain("| unknown | a\\|b c |");
  });
  it("adds the newest run first in the real log", () => {
    const md = readFileSync(join(import.meta.dirname, "../docs/RUN-LOG.md"), "utf8");
    const out = addRow(md, run).split("\n");
    const i = out.indexOf(row(run));
    expect(out[i - 1]).toMatch(/^\|[ -|]+\|$/);
    expect(out[i + 1]).toMatch(/^\| 20\d\d-/);
    expect(out).toHaveLength(md.split("\n").length + 1);
  });
});
