# Ordinary-journal input boundary check — October 23, 2026

## Scope and observed result

Ran a local assertion-based audit against the committed prepareWorkplaceClaudeRequest helper using eleven synthetic cases. Eight prepared; three oversized/escaped cases rejected with CLAUDE_INPUT. No application code changed, HTTP/provider request, credential access, database write, consent change or spending reservation occurred.

Reproducible fixture definitions: output/release/workplace-input-boundary-cases.json. Expand seed.repeat(repeat); for padRequestToBytes, prepare the seed first, then append ASCII `a` exactly target minus current serialized UTF-8 bytes times. Do not trim or normalize source. Hashes below refer to the exact resulting serialized generation request, not the fixture-definition file.

| Case | Source UTF-16 units | Source UTF-8 bytes | Entire request bytes | Result |
| --- | ---: | ---: | ---: | --- |
| English | 1740 | 1740 | 2783 | Prepared |
| Filipino | 1840 | 1840 | 2883 | Prepared |
| Cebuano | 1680 | 1680 | 2723 | Prepared |
| Emoji | 1160 | 1280 | 2323 | Prepared |
| Quotes, slashes, tabs and newlines | 1300 | 1300 | 2663 | Prepared |
| ASCII boundary | 3957 | 3957 | 5000 | Prepared |
| Unicode boundary | 3952 | 3957 | 5000 | Prepared |
| JSON-escaping boundary | 3941 | 3941 | 5000 | Prepared |
| Storage maximum, ASCII | 8000 | 8000 | — | Rejected |
| Storage maximum, emoji | 8000 | 16000 | — | Rejected |
| Escaped control-character overflow | 1000 | 1000 | — | Rejected |

Each accepted case round-tripped exactly through both JSON layers. Each boundary case produced exactly 5000 serialized bytes; adding one ASCII byte rejected it. Every accepted case retained the 14000-input engineering allowance, 1024-output ceiling and computed 9560-micro-USD reservation using the fixed valid test instant 2026-10-23T00:00:00Z. Computing this reservation did not spend or reserve anything.

Canonical pilot ledger, started marker, continuity copy and stop were SHA-256 compared before/after: unchanged. Stop present, no lock held, ledger/continuity identical. Existing reservations were not reset or refunded.

## Exact prepared request SHA-256

- english: 69be52df8c4623322b45a2068066056ae5e48c50f071b398f0a91fd42843d3a3
- filipino: 296ed4af9539e68cc18225e44529a084bdd251ba815bc6f0a0969da53a53adb6
- cebuano: 0ed4bc9e3960a982c826649164e0a60d3399b89a4f9de399318e9f1187c22822
- emoji: 3d42f4663b2ebac8ab24c907d4cb3a35e6652224bb0127fe02a2a2f63a04e5ff
- escaped: 47ff1a4ff6f3a6584a03944da261f37a996460e3610f92a26cc3d0db43f9e55f
- boundary-ascii: 24bffb66c7782861ba9b8260fa0368df3d9ccdc675f0ef4d94c255fc561c3362
- boundary-unicode: 4cac980162eabdb75230ceebbcd7b37ff4c26952d3fd0835a26faf45ba11300e
- boundary-escaping: 5bdb37401eff8c49b1e13318a7fc874859e18087b265f7eb3336b6293f790a51

## Limitations and next authorization

This checks bytes, fidelity, rejection and arithmetic—not tokenization, language quality, model detection, actual billing or production readiness. Repetitive synthetic text and mostly-ASCII language samples are not comprehensive stress tests. Padding these examples with ASCII does not establish a worst-case Unicode/token distribution. No observed provider token counts exist for these eight cases; the general-input token bound remains unverified.

Recommended next bounded check: obtain separate permission to send only these eight exact accepted synthetic prompts to Anthropic's token-count endpoint, one call per case, no retries, generation or stop removal. Verify current official endpoint documentation before execution. Count payload must use the prepared model/system/messages/thinking/output_config, omitting generation-only selectors. Counts remain estimates for these examples, not a proof covering every permitted journal or an invoice cap. A broader live runtime is not authorized by this report.

## Separately approved provider counts — completed

The user approved the eight-count check. Executed October 23, 2026, 03:36:00–03:36:03 Manila (2026-10-22T19:36:00.893Z–19:36:03.406Z). Each reconstructed prepared request matched its recorded SHA-256 before credential loading or HTTP. Exactly eight POST /v1/messages/count_tokens requests used claude-haiku-5-5, pinned API version 2023-06-01, and only model/system/messages/thinking/output_config. All returned HTTP 200. No generation, retry, alternate version/model, production write or setting change.

Observed input counts: English 922; Filipino 1263; Cebuano 1223; emoji 803; escaped 1022; ASCII boundary 4225; Unicode boundary 4223; escaping boundary 4219. All are below the unchanged 14000 engineering allowance. The observed maximum is 4225 for these specific samples, not a universal upper bound. No key/header values/raw provider errors were displayed or saved.

The canonical ledger and all three sidecars were hash-compared before/after and unchanged. Stop remains present, no lock is held, no reservation was added/reset and the price profile was not refreshed. Machine-readable results and count-payload hashes: output/release/workplace-input-token-counts-2026-10-22T19-36-03Z.json.

Official documentation rechecked before execution: [Count tokens API](https://platform.claude.com/docs/en/api/messages/count_tokens) and [token-counting guide](https://platform.claude.com/docs/en/build-with-claude/token-counting). The guide describes free token counting and estimates; counting does not exercise generation-only tier/geography/output behavior or demonstrate detection accuracy. The eight successes improve sample evidence only. General-input accounting guarantees and ordinary-student live processing remain unapproved/unverified; no silent enablement follows. No application code changed and no full regression suite was rerun for these operational checks.
