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

Checked 2 January 2027. **6 done, 7 partly done, 4 missing.**

Code was read at commit `21fbc5e`; `main` on GitHub differs from it only by
newer `data/snapshots/board-*.json` files. Lint, typecheck and all 56 tests
passed. The first three entries under 1.1 were updated later the same day, after
the daily census work was merged (`f20daf5`, 74 tests passing) and a full run
was published, and again after the manual transcriptions were merged (`ad01d5d`,
74 tests passing) and a second full run replaced that day's snapshot. "Latest
snapshot" means
[snapshot-2027-01-02](https://github.com/Garkuwa-Studio/assay-indexer/releases/tag/snapshot-2027-01-02)
(ledgers 66317775 to 66318680, [run](https://github.com/Garkuwa-Studio/assay-indexer/actions/runs/53275482653)). Files marked (board) or (docs) are in the
`assay-board` and `assay-docs` repos; `assay-board` is private.

### 1.1 Indexer v1

- **Done: 100% of discoverable anchored assets covered, method documented.**
  - The method, and what it does not cover, is in [methodology.md](methodology.md), "How assets are discovered". The code is in `src/census/horizon.ts` and `src/toml/index.ts`.
  - Runs now count the files that loaded and failed, by reason (`summary.toml_files`), retry temporary failures once and match `code_template`. Tests: `test/toml.test.ts`, `test/run.test.ts`.
  - "Covered" means every asset matched in a `stellar.toml` file that loaded. In the latest snapshot 7,494 of 19,723 files loaded, and 22,754 assets were kept.
  - What the other 12,229 files would have listed is unknown. 1,002 of them still had a temporary failure after the second try.
- **Partly done: daily refresh for 7 consecutive days.**
  - The workflow is now daily (`.github/workflows/census.yml`), and every run is recorded in [RUN-LOG.md](RUN-LOG.md). Still needed: 7 consecutive days started by schedule. None has run on the daily schedule yet; both published 2 January runs were started by hand.
  - A failed run opens an issue: a forced failure ([run](https://github.com/Garkuwa-Studio/assay-indexer/actions/runs/53243600974)) opened [#2](https://github.com/Garkuwa-Studio/assay-indexer/issues/2). A run that passes a publish limit is not published: [run](https://github.com/Garkuwa-Studio/assay-indexer/actions/runs/53244356096), [#5](https://github.com/Garkuwa-Studio/assay-indexer/issues/5).
  - Before this, it ran weekly. 10 of the 11 scheduled runs from 19 October to 28 December 2026 succeeded. The 2 November run failed (HTTP 429 from stellar.expert) and was re-run by hand on 3 November.
  - The board's refresh is still weekly: `.github/workflows/refresh.yml` (board).
- **Done: ledger and timestamp on each asset record.**
  - Each record now has its own `ledger` and `computed_at` (`AssetEntry` in `src/types.ts`; tested in `test/run.test.ts`).
  - In the latest snapshot all 22,754 records have both, and every ledger is within the run.
- **Done: four fixture tests.**
  - Each goes through a full run in `test/run.test.ts`: missing link (CASH, anchored with no `attestation_of_reserve` in `test/fixtures/stellar.toml`), broken link (GOLD, HTTP 403), unstructured PDF (BOND, `test/fixtures/report.pdf`), structured report (USDX, `test/fixtures/reserves.json`).
  - The missing-link asset ends as `NO_REPORT_LINK`, with its report date, age and coverage null.
- **Done: manually transcribed figures flagged.**
  - `manually_transcribed` is set in `src/run.ts` and tested in `test/run.test.ts`, `test/api.test.ts` and `test/manual.test.ts`.
  - 20 headline assets have a transcription in `data/manual/`, each with its source, page and as-of date. All 20 are flagged in the latest snapshot, and their figures match the files.
  - Of the 37 assets with a working reserve link, 16 have a recent report (under 35 days), 4 an older one and 17 an unknown date. [worklist.md](transcription/worklist.md) gives the type of each link and the reason.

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
  - The [board](https://assay.wtf/board/) is live. Asset IDs, domains and statuses in its [census.json](https://assay.wtf/census.json) match the 2026-12-28 release. It did not yet show the 2027-01-02 release when checked that day.
  - No live API was found: [assay.wtf/v1/assets](https://assay.wtf/v1/assets) returns 404 and `api.assay.wtf` does not resolve.
  - The two would not match as built. The API serves the full snapshot (`src/api/store.ts`), and the board shows only the headline set (`boardFile` in `src/snapshot.ts`).
  - The only full snapshot in the repo is 12 October 2026, so an API deployed from it would serve that one.
- **Partly done: a source link for every figure.**
  - Asset pages link the `stellar.toml`, the reserve link and the source of any transcription: `src/pages/board/[id].astro` (board).
  - Holder counts name stellar.expert and the date but have no link. No check covers every figure.
- **Missing: a test correction processed end to end.** The [public log](https://docs.assay.wtf/project/corrections/) says "No corrections yet", and the only [issues](https://github.com/Garkuwa-Studio/assay-indexer/issues?q=is%3Aissue) in the repo are about failed census runs.
- **Done: disclaimers on every asset page.** All 257 live asset pages had the disclaimer on 2 January 2027. `scripts/check-dist.mjs` (board) fails the build check if one lacks it.
- **Done: Lighthouse accessibility of 95 or more.** CI fails below 95 (`lighthouserc.json`, board) and passed on 29 December 2026: [run](https://github.com/Garkuwa-Studio/assay-board/actions/runs/52583995700). It tests the built site on four pages: home, board, method and one asset page (CETES).
- **Partly done: API documented with examples.**
  - The [README](../README.md#api) lists the endpoints and filters, with no example request or response.
  - The docs have examples for the [board data files](https://docs.assay.wtf/reference/board-data/), not for the API. That page also says the indexer repo is private; it is now public.
- **Partly done: the four endpoints.** `/v1/assets`, `/v1/assets/{code}-{issuer}` and `/v1/summary` are in `src/api/app.ts` and tested in `test/api.test.ts`, but not deployed. `/v1/history` does not exist.
- **Partly done: correction form and CC BY 4.0.**
  - The form exists (`.github/ISSUE_TEMPLATE/correction.yml`) and all 257 live asset pages link to it. It needs a GitHub account.
  - The data is not yet published under CC BY 4.0. The docs say "to be published with the API in T1": `src/content/docs/project/safeguards.md`, line 45 (docs).
