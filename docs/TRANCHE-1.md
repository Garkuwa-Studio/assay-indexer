# Tranche 1: criteria, working rules and status

## Section 1: COMPLETION CRITERIA (SCF #46, Tranche 1, internal deadline 22 January 2027)

### 1.1 Indexer v1

- 100% of anchored assets discoverable from issuer stellar.toml files are covered, with the discovery method documented
- Refresh runs at least daily for 7 consecutive days without manual intervention
- Each asset record carries the ledger and timestamp it was computed at
- Fixture tests pass for a missing link, a broken link, an unstructured PDF, and a structured report
- Manually transcribed figures are flagged in the data

### 1.2 Risk-context checks

- Every check implemented and shown per asset with the ledger it was read at (issuer flags, signer thresholds, redemption path, exit liquidity, collateral signature validity windows)
- Expired collateral signatures flagged in a fixture test and on at least one live or testnet example
- Liquidity figures reproducible from a documented script
- Issuer flags match Horizon for a published sample of 10 assets

### 1.3 Public board v1, API v1 and correction workflow

- Board and API live and returning identical data
- Every displayed figure has a source link
- A test correction processed end to end and visible in the public log
- Disclaimers on every asset page
- Lighthouse accessibility score of 95 or more
- API documented with examples
- Endpoints: /v1/assets, /v1/assets/{code}-{issuer}, /v1/summary, /v1/history
- Issuer correction requests via a form, and board data published under CC BY 4.0

## Section 2: WORKING RULES

- Plan first and wait for my approval before writing code.
- Unknown is null, and pages say "unknown". Never guess or fill a gap.
- Never call a report old, recent or late unless its date is known.
- Facts with sources. No scores, grades or opinions about an issuer.
- Check Stellar behaviour against the current SEPs and Horizon docs, and link what you used.
- Tests use recorded fixtures and never call the live network.
- Read only: no mainnet transactions and no secret keys in this tranche.
- Never print, log or commit a secret.
- Add API fields; don't rename or remove existing ones.
- Never mark a criterion done without evidence: a test, URL, file or run log.
- Don't push, deploy or change DNS. Tell me the step and I will do it.

## Section 3: Status

Checked 2 January 2027. **3 done, 10 partly done, 4 missing.**

Code was read at commit `21fbc5e`; `main` on GitHub differs from it only by
newer `data/snapshots/board-*.json` files. Lint, typecheck and all 56 tests
passed. "Latest snapshot" means
[snapshot-2026-12-28](https://github.com/Garkuwa-Studio/assay-indexer/releases/tag/snapshot-2026-12-28)
(ledgers 66232462 to 66233174). Files marked (board) or (docs) are in the
`assay-board` and `assay-docs` repos; `assay-board` is private.

### 1.1 Indexer v1

- **Partly done: 100% of discoverable anchored assets covered, method documented.**
  - The method is documented in [methodology.md](methodology.md), "What a run does", and implemented in `src/census/horizon.ts` and `src/toml/index.ts`.
  - Nothing measures the 100%. A `stellar.toml` that fails to load is tried once, and its assets are left out without being counted (`src/run.ts`, steps 2 and 3). In the local cache of the 12 October 2026 run, 12,245 of 19,346 files did not load or parse, 9,395 of them because the domain did not resolve.
  - Discovery starts from Horizon's asset list and matches exact `code` and `issuer`. Entries that use `code_template` or name only a contract are not matched (`findCurrency` in `src/toml/index.ts`).
- **Partly done: daily refresh for 7 consecutive days.**
  - The census is scheduled weekly, not daily (`.github/workflows/census.yml`, line 13). All 11 scheduled runs from 19 October to 28 December 2026 succeeded: [run log](https://github.com/Garkuwa-Studio/assay-indexer/actions/workflows/census.yml).
  - The board's refresh is weekly too: `.github/workflows/refresh.yml` (board).
- **Partly done: ledger and timestamp on each asset record.**
  - They are on the snapshot and on every data response of the API (`meta` in `src/api/app.ts`; `test/api.test.ts`).
  - The asset record has neither field (`AssetEntry` in `src/types.ts`).
- **Partly done: four fixture tests.**
  - Passing in `test/run.test.ts`: broken link (GOLD, HTTP 403), unstructured PDF (BOND, `test/fixtures/report.pdf`), structured report (USDX, `test/fixtures/reserves.json`).
  - A missing link is tested only as a function input (`test/status.test.ts`) and a hand-built record (`test/headline.test.ts`). No fixture asset goes through a run and ends as `NO_REPORT_LINK`.
- **Done: manually transcribed figures flagged.**
  - `manually_transcribed` is set in `src/run.ts` and tested in `test/run.test.ts`, `test/api.test.ts` and `test/manual.test.ts`.
  - No real transcription exists yet: `data/manual/` is empty and the latest board file has none.

### 1.2 Risk-context checks

- **Partly done: every check implemented and shown per asset with its ledger.**
  - Collateral signature validity windows: `valid_from` and `valid_to` are in the data (`src/collateral/index.ts`, `test/collateral.test.ts`). The asset page does not show them: `src/pages/board/[id].astro` (board).
  - Redemption path: only the issuer's `redemption_instructions` text is recorded and shown (`src/toml/index.ts`). The path itself is not checked.
  - Issuer flags, signer thresholds and exit liquidity: no code in `src/`.
  - No check records the ledger it was read at.
- **Missing: expired collateral signatures flagged.**
  - There is no expired field and no test for one.
  - Two live examples are in the latest snapshot: SLX (valid to 2022-06-14) and SSLX (valid to 2026-01-01). The [SSLX page](https://assay.wtf/board/SSLX-GBHFGY3ZNEJWLNO4LBUKLYOCEK4V7ENEBJGPRHHX7JU47GWHBREH37UR/) says "signature checks out" and does not mention the end date.
- **Missing: liquidity figures reproducible from a documented script.** No liquidity code or script exists in this repo.
- **Missing: issuer flags match Horizon for a published sample of 10 assets.** Flags are not read, and no sample is published.

### 1.3 Public board v1, API v1 and correction workflow

- **Partly done: board and API live with identical data.**
  - The [board](https://assay.wtf/board/) is live. Asset IDs, domains and statuses in its [census.json](https://assay.wtf/census.json) match the latest release.
  - No live API was found: [assay.wtf/v1/assets](https://assay.wtf/v1/assets) returns 404 and `api.assay.wtf` does not resolve.
  - The two would not match as built. The API serves the full snapshot (`src/api/store.ts`), and the board shows only the headline set (`boardFile` in `src/snapshot.ts`).
  - The only full snapshot in the repo is 12 October 2026, so an API deployed from it would serve that one.
- **Partly done: a source link for every figure.**
  - Asset pages link the `stellar.toml`, the reserve link and the source of any transcription: `src/pages/board/[id].astro` (board).
  - Holder counts name stellar.expert and the date but have no link. No check covers every figure.
- **Missing: a test correction processed end to end.** The [public log](https://docs.assay.wtf/project/corrections/) says "No corrections yet", and the repo has [no issues](https://github.com/Garkuwa-Studio/assay-indexer/issues?q=is%3Aissue).
- **Done: disclaimers on every asset page.** All 257 live asset pages had the disclaimer on 2 January 2027. `scripts/check-dist.mjs` (board) fails the build check if one lacks it.
- **Done: Lighthouse accessibility of 95 or more.** CI fails below 95 (`lighthouserc.json`, board) and passed on 29 December 2026: [run](https://github.com/Garkuwa-Studio/assay-board/actions/runs/52583995700). It tests the built site on four pages: home, board, method and one asset page (CETES).
- **Partly done: API documented with examples.**
  - The [README](../README.md#api) lists the endpoints and filters, with no example request or response.
  - The docs have examples for the [board data files](https://docs.assay.wtf/reference/board-data/), not for the API. That page also says the indexer repo is private; it is now public.
- **Partly done: the four endpoints.** `/v1/assets`, `/v1/assets/{code}-{issuer}` and `/v1/summary` are in `src/api/app.ts` and tested in `test/api.test.ts`, but not deployed. `/v1/history` does not exist.
- **Partly done: correction form and CC BY 4.0.**
  - The form exists (`.github/ISSUE_TEMPLATE/correction.yml`) and all 257 live asset pages link to it. It needs a GitHub account.
  - The data is not yet published under CC BY 4.0. The docs say "to be published with the API in T1": `src/content/docs/project/safeguards.md`, line 45 (docs).
