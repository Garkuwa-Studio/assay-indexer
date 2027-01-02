import { describe, expect, it } from "vitest";
import type { Fetcher } from "../src/http.js";
import { fixtureSnapshot, ORG } from "./fixture-run.js";
import { errors } from "./helpers.js";

describe("runCensus (fixtures only)", () => {
  it("builds a snapshot with neutral statuses and the board summary", async () => {
    const { snap, calls } = await fixtureSnapshot();
    expect(calls.filter((c) => c === ORG)).toHaveLength(1); // one fetch per stellar.toml
    expect(snap.ledger_start).toBe(64905000);
    expect(snap.assets.map((a) => a.code)).toEqual(["BOND", "CASH", "GOLD", "USDX"]); // anchored only; MEME not anchored

    const by = Object.fromEntries(snap.assets.map((a) => [a.code, a]));
    expect(by.USDX).toMatchObject({
      status: "STRUCTURED_REPORT",
      report_date_source: "structured",
      report_age_days: 11, // 2026-09-30T23:59:59Z → 2026-10-12T12:00Z
      coverage_as_stated: 1.01,
      manually_transcribed: false,
      supply: null,
    });
    expect(by.BOND).toMatchObject({
      status: "UNSTRUCTURED_REPORT",
      report_kind: "pdf",
      report_date_source: "manual",
      coverage_as_stated: 1.25,
      manually_transcribed: true,
    });
    expect(by.GOLD!.status).toBe("LINK_BROKEN");
    expect(by.GOLD!.reserve_link_on_issuer_domain).toBe(false);
    expect(by.GOLD!.headline).toBeNull();
    expect(by.USDX!.reserve_link_on_issuer_domain).toBe(true);
    expect(by.GOLD!.report_link?.error_kind).toBe("blocked_403");
    expect(by.GOLD!.toml.currency_via).toBe("https://example.org/.well-known/GOLD.toml");

    // Each record carries the ledger of the Horizon page it was read from.
    expect(snap.assets.every((a) => a.ledger === 64904321)).toBe(true);
    expect(snap.assets.every((a) => a.computed_at === "2026-10-12T12:00:00.000Z")).toBe(true);
    expect(snap.ledger).toBe(64905000);

    expect(snap.summary).toMatchObject({
      toml_files: { total: 2, loaded: 1, failed: { not_toml: 1 } },
      linked_currency_files: { total: 1, loaded: 1, failed: {} },
      assets_with_toml_link: 6,
      assets_listed: 5,
      assets_invalid_home_domain: 1,
      self_declared_anchored: 4,
      // GOLD links to blocked.example, not its issuer's domain, and has no
      // holder data, so it is outside the headline set. So is CASH: no link.
      assets_checked: 2,
      with_report_link: 2,
      with_working_link: 2,
      with_recent_report: 2,
      with_unknown_report_date: 0,
      by_status: {
        NO_REPORT_LINK: 0,
        LINK_BROKEN: 0,
        UNSTRUCTURED_REPORT: 1,
        STRUCTURED_REPORT: 1,
      },
    });
  });

  it("records an anchored asset without a reserve link as NO_REPORT_LINK, with nothing filled in", async () => {
    const { snap, sleeps } = await fixtureSnapshot();
    const cash = snap.assets.find((a) => a.code === "CASH")!;
    // The issuer's file loaded and lists the asset: the link is missing, not unread.
    expect(cash.toml).toMatchObject({ http_status: 200, error_kind: null, currency_listed: true });
    expect(cash.sep1).toMatchObject({ is_asset_anchored: true, attestation_of_reserve: null });
    expect(cash).toMatchObject({
      status: "NO_REPORT_LINK",
      report_link: null,
      report_kind: null,
      report_date: null,
      report_date_source: null,
      report_age_days: null,
      stated: null,
      coverage_as_stated: null,
      coverage_basis: null,
      manually_transcribed: false,
      ledger: 64904321,
      computed_at: "2026-10-12T12:00:00.000Z",
    });
    expect(sleeps).toEqual([]); // nothing to retry
  });
});

describe("temporary failures", () => {
  const PDF = "https://example.org/report.pdf";
  const MIN = 60_000;
  /** Time out the first `times` requests for `url`, then answer from the fixtures. */
  const failing = (url: string, times: number) => {
    const state = { tries: 0 };
    const wrap =
      (f: Fetcher): Fetcher =>
      async (u, init) => {
        if (u === url && ++state.tries <= times) throw errors.timeout();
        return f(u, init);
      };
    return { state, wrap };
  };
  const bond = (r: Awaited<ReturnType<typeof fixtureSnapshot>>) =>
    r.snap.assets.find((a) => a.code === "BOND")!;

  it("keeps a reserve link that recovers on a later try", async () => {
    const { state, wrap } = failing(PDF, 2);
    const r = await fixtureSnapshot(wrap);
    expect(state.tries).toBe(3);
    expect(r.sleeps).toEqual([1 * MIN, 2 * MIN]);
    expect(bond(r).status).toBe("UNSTRUCTURED_REPORT");
    expect(bond(r).report_link?.error_kind).toBeNull();
  });
  it("records a link that never recovers as broken, after four tries", async () => {
    const { state, wrap } = failing(PDF, Infinity);
    const r = await fixtureSnapshot(wrap);
    expect(state.tries).toBe(4);
    expect(r.sleeps).toEqual([1 * MIN, 2 * MIN, 5 * MIN]);
    expect(bond(r).status).toBe("LINK_BROKEN");
    expect(bond(r).report_link?.error_kind).toBe("timeout");
  });
  it("does not retry a refusal (HTTP 403)", async () => {
    const { calls, sleeps } = await fixtureSnapshot();
    expect(calls.filter((c) => c === "https://blocked.example/transparency")).toHaveLength(1);
    expect(sleeps).toEqual([]);
  });
  it("tries a stellar.toml a second time, after a minute", async () => {
    const { state, wrap } = failing(ORG, 1);
    const r = await fixtureSnapshot(wrap);
    expect(state.tries).toBe(2);
    expect(r.sleeps).toEqual([1 * MIN]);
    expect(r.snap.assets).toHaveLength(4);
    expect(r.snap.summary.toml_files?.loaded).toBe(1);
  });
});
