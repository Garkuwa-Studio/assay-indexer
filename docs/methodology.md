# Methodology

How a census run works, what goes into the headline set, and how manual
transcriptions are recorded. For a quick overview, see the
[README](../README.md).

## What a run does

1. Pages through Horizon `/assets`, recording the ledger and time of each
   page and keeping assets with a `home_domain`
   (Horizon's `_links.toml`). Invalid domains are counted and skipped.
2. Fetches each `stellar.toml` once, follows `toml = "…"` currency links,
   and matches `[[CURRENCIES]]` by code **and** issuer.
3. Keeps assets with `is_asset_anchored = true` or an
   `attestation_of_reserve` link.
4. Fetches each reserve link (GET): HTTP status, final URL, content type,
   size, `Last-Modified`, SHA-256 of the body, and the kind of failure. A
   temporary failure is tried up to three more times, after 1, 2 and 5
   minutes; `checked_at` is the time of the last try.
5. Reads figures from a `reserve-report-v0` JSON report, or from a manual
   transcription in `data/manual/`.
6. Checks `collateral_address_signatures` for Stellar addresses and reads
   their balances.
7. Records Horizon's ledger before and after, and writes the snapshot.
8. **Enrich** (`pnpm enrich <snapshot>`, also run at the end of `pnpm census`):
   adds trustline counts from stellar.expert and marks the board's headline
   set, then writes a compact `board-<date>.json` next to the snapshot.

A run is resumable: the Horizon cursor, asset list and fetched
`stellar.toml` files are cached in `data/cache/` (git-ignored).

## How assets are discovered

Discovery starts from the ledger, not from a list of known issuers:

1. Horizon's [`/assets`](https://developers.stellar.org/docs/data/apis/horizon/api-reference/list-all-assets)
   lists every classic asset. Where the issuing account has a `home_domain`,
   Horizon adds a link to that domain's `stellar.toml`.
2. That file is read under
   [SEP-1](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0001.md).
   An asset matches a `[[CURRENCIES]]` entry with its issuer and either its
   exact `code` or a `code_template` (`?` is any one character). Entries that
   only link to another file (`toml = "…"`) are followed.
3. A temporary failure (timeout, network, HTTP 429 or 5xx) is tried a second
   time, at least a minute later.

`summary.toml_files` and `summary.linked_currency_files` say how many files
were fetched, loaded and failed, by reason. **Coverage is every asset matched
in a file that loaded.** These are not covered:

- assets whose file did not load in that run; the file count is published, but
  what such a file would have listed is unknown;
- assets whose issuer has no `home_domain`, or an invalid one
  (`assets_invalid_home_domain`);
- tokens that exist only as a contract (SEP-1's `contract` field), because
  Horizon's `/assets` does not list them.

## Ledger and time on each record

Every asset record has its own `ledger` and `computed_at`: the ledger in
Horizon's `Latest-Ledger` header on the page that listed the asset, and the
time that page arrived. They are `null` if Horizon did not send the header or
the run resumed an older cache. Other readings keep their own time:
`report_link.checked_at` for the reserve link and `run.holders_source.fetched_at`
(`holders_source` in the board file) for holder counts.
The snapshot's own `ledger` is the last ledger of the whole run.

## Why the full snapshot is much larger than the board

Any issuer can write `is_asset_anchored = true`. In the 2026-12-28 snapshot
21,301 assets on 439 domains did, and the board showed 257 assets. Of the
21,301:

- 21,042 had fewer than 50 trustlines, or none that stellar.expert listed;
- 249 met the board's rule below.

**The full list** is in every
[release](https://github.com/Garkuwa-Studio/assay-indexer/releases) as
`snapshot-YYYY-MM-DD.json.gz`. Releases made after 2026-12-28 also have it under
a fixed name, so this address always gives the newest:

```text
https://github.com/Garkuwa-Studio/assay-indexer/releases/latest/download/snapshot.json.gz
```

The board's list is `board.json` at the same address.

## Headline set

`is_asset_anchored = true` is self-declared, and on mainnet most such assets
are tokens on domains that resemble institutions they are not part of. The
board's headline figures therefore cover assets that claim backing
(declared anchored, or publishing `attestation_of_reserve`) **and** have
either:

- at least **50 funded holders** (trustlines with a balance, from
  stellar.expert's public API; Horizon does not report this), or
- an `attestation_of_reserve` link on the **same registrable domain** as the
  issuer's `home_domain` (Public Suffix List, private suffixes included).
  A link to another company's page or to a block explorer does not count.

Every asset keeps `holders`, `reserve_link_on_issuer_domain` and `headline`
(the reason, or `null`) so the rule can be checked. Assets outside the set
stay in the full snapshot; `self_declared_anchored` counts all of them.

## Report age and coverage

- `report_age_days` comes only from a date stated in a structured report or
  a manual transcription. A PDF's file date is recorded as
  `report_date_source: "pdf_metadata"` but never used as the report's age.
  HTTP headers are never used.
- `summary.with_recent_report` counts board assets whose `report_age_days` is
  known and under 35.
- `summary.with_unknown_report_date` counts board assets whose reserve link
  works but whose `report_age_days` is `null`. Read the two together: in the
  2026-12-28 snapshot all 37 working links had no known report date, so "0
  recent" meant "not known", not "old". A PDF's file date does not count as
  known.
- `coverage_as_stated` = stated reserves ÷ stated liabilities, only when the
  units can be compared without an assumption (same unit, or liabilities in
  the token and reserves in the fiat currency the issuer's stellar.toml
  names). Otherwise `null`, with the reason in `coverage_basis`.

`LINK_BROKEN` assets carry `report_link.error_kind`: `http_4xx`,
`blocked_403`, `http_5xx`, `timeout`, `redirect_loop`, `dns`, `tls` or
`network`.

## Manual transcriptions

`data/manual/*.yaml`, one entry or a list. Required: `asset`
(`CODE-ISSUER`), `source_url`, `page`, `transcribed_on`, `transcriber`,
`as_of`, `reserves`. An entry missing any of these fails the run. The API
marks these figures `"manually_transcribed": true`.

```yaml
asset: CODE-GABC…
source_url: https://issuer.example/reserves-2026-09.pdf
page: 3
transcribed_on: 2026-10-12
transcriber: github-handle
as_of: 2026-09-30
reserves:
  - { type: cash, amount: "1010000.00", unit: USD }
liabilities: { supply: "1000000.00", unit: USD }
```

## Daily census

`.github/workflows/census.yml` runs every day at 01:17 UTC, with a backup at
13:47 UTC that stops if that day's snapshot is already published. GitHub can
start scheduled runs late (past runs began 5 to 15 hours after their slot), so
a snapshot is dated by the UTC day its census actually started. Runs never
overlap; a second run waits for the first.

A full run on `main` commits the small `data/snapshots/board-YYYY-MM-DD.json`
and publishes a release `snapshot-YYYY-MM-DD`. Full snapshots are not
committed. Every run, including a failed one, adds a row to
[RUN-LOG.md](RUN-LOG.md). A failed run opens an issue labelled
`census-failure`, or comments on the one already open.

### Limits before publishing

Each run is compared with the last published board file (`src/guard.ts`). Past
any limit, nothing is published and the last good snapshot stays.

| Measure | Worst past change | Blocked at |
|---|---|---|
| Assets with a toml link | never fell | 5% fall |
| Assets with holder counts | never fell | 10% fall |
| Assets listed in their toml | 22.5% fall | 40% fall |
| Self-declared anchored | 16.1% fall | 35% fall |
| Board assets | 5.0% fall | 15% fall |
| Working reserve links | 5.6% fall | 30% fall |
| Previous board assets still present | 89.7% kept | under 80% kept |

"Past" means the 12 snapshots from 2026-10-13 to 2026-12-28, compared in
order; most are a week apart. The counts that depend on issuer websites swing
because whole domains, often with about 200 assets each, fail to load in one
run and load in the next. A rise of more than 35% is noted in the run log but
not blocked.

### Running it by hand

From the Actions tab. `max_assets` caps a test run. `accept_change` publishes
past a limit, for use only after checking that the change is real (the blocked
files are kept as a run artifact for 30 days). `force_failure` tests the
failure issue. Capped runs, and runs on any branch but `main`, are never
published.

## Why Hono

The API is small, read-only and versioned. Hono is a few KB, uses
Web-standard Request/Response, and runs unchanged on Node, Docker or an edge
host.
