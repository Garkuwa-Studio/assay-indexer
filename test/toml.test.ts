import { describe, expect, it } from "vitest";
import {
  fetchToml,
  findCurrency,
  isTemporary,
  matchesTemplate,
  sep1Fields,
  tally,
} from "../src/toml/index.js";
import { errors, fixture, fixtureFetcher, ISSUER } from "./helpers.js";

const T = "https://example.org/.well-known/stellar.toml";

describe("fetchToml", () => {
  it("parses a stellar.toml", async () => {
    const t = await fetchToml(
      fixtureFetcher({ [T]: { body: fixture("stellar.toml").toString() } }),
      T,
    );
    expect(t.error_kind).toBeNull();
    expect(Array.isArray(t.data?.CURRENCIES)).toBe(true);
  });
  it("records an HTML page served as stellar.toml as not_toml", async () => {
    const t = await fetchToml(
      fixtureFetcher({ [T]: { body: fixture("not-toml.html").toString() } }),
      T,
    );
    expect(t.http_status).toBe(200);
    expect(t.error_kind).toBe("not_toml");
    expect(t.data).toBeNull();
  });
  it("records 404 and DNS failures", async () => {
    expect(
      (await fetchToml(fixtureFetcher({ [T]: { status: 404, body: "" } }), T)).error_kind,
    ).toBe("http_4xx");
    expect((await fetchToml(fixtureFetcher({ [T]: { throws: errors.dns() } }), T)).error_kind).toBe(
      "dns",
    );
  });
});

describe("findCurrency", () => {
  const f = fixtureFetcher({
    [T]: { body: fixture("stellar.toml").toString() },
    "https://example.org/.well-known/GOLD.toml": { body: fixture("GOLD.toml").toString() },
  });
  it("matches code AND issuer", async () => {
    const t = await fetchToml(f, T);
    const m = await findCurrency(t.data!, "USDX", ISSUER, async () => null);
    expect(m?.via).toBe("stellar.toml");
    expect(await findCurrency(t.data!, "USDX", "GOTHER", async () => null)).toBeNull();
  });
  it("follows toml = links to currency files", async () => {
    const t = await fetchToml(f, T);
    const m = await findCurrency(
      t.data!,
      "GOLD",
      ISSUER,
      async (u) => (await fetchToml(f, u)).data,
    );
    expect(m?.via).toBe("https://example.org/.well-known/GOLD.toml");
    expect(sep1Fields(m!.currency).anchor_asset_type).toBe("commodity");
  });
  it("applies a code_template, with an exact code first", async () => {
    const data = {
      CURRENCIES: [
        { code_template: "CORN????", issuer: ISSUER, name: "template" },
        { code: "CORN2027", issuer: ISSUER, name: "exact" },
      ],
    };
    const find = async (code: string) =>
      (await findCurrency(data, code, ISSUER, async () => null))?.currency.name;
    expect(await find("CORN2026")).toBe("template");
    expect(await find("CORN2027")).toBe("exact");
    expect(await find("CORN27")).toBeUndefined();
    expect(matchesTemplate("A?C", "ABC")).toBe(true);
    expect(matchesTemplate("A?C", "ABD")).toBe(false);
    expect(matchesTemplate(undefined, "ABC")).toBe(false);
  });
  it("normalises missing and empty fields to null", () => {
    const s = sep1Fields({ code: "X", attestation_of_reserve: "  " });
    expect(s.attestation_of_reserve).toBeNull();
    expect(s.is_asset_anchored).toBeNull();
    expect(s.collateral_addresses).toEqual([]);
  });
});

describe("failed files", () => {
  const t = (error_kind: string | null, http_status: number | null = null, error = "") =>
    ({ url: T, http_status, error_kind, error, data: null }) as Parameters<typeof isTemporary>[0];
  it("retries only failures that may pass", () => {
    for (const x of [t("timeout"), t("network"), t("http_5xx", 503), t("http_4xx", 429)])
      expect(isTemporary(x)).toBe(true);
    expect(isTemporary(t("dns", null, "getaddrinfo EAI_AGAIN a.example"))).toBe(true);
    for (const x of [t(null, 200), t("http_4xx", 404), t("dns", null, "ENOTFOUND"), t("not_toml")])
      expect(isTemporary(x)).toBe(false);
  });
  it("counts files by reason", () => {
    expect(tally([t(null, 200), t("dns"), t("dns"), t("timeout")])).toEqual({
      total: 4,
      loaded: 1,
      failed: { dns: 2, timeout: 1 },
    });
  });
});
