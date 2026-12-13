# Completed preliminary workplace evaluation — October 24, 2026

The approved twelve-example synthetic Claude evaluation is complete. The final two Cebuano examples were processed on October 24 after the UTC daily cap reset; the ten October 23 predictions were reused, not resent. All twelve genuine predictions agree with the reference labels approved by Loui Jay Naquines on October 23.

| Language | Predictions | Label agreements | False positives | False negatives | Priority errors | Unavailable |
|---|---:|---:|---:|---:|---:|---:|
| English | 4 | 4 | 0 | 0 | 0 | 0 |
| Filipino | 4 | 4 | 0 | 0 | 0 | 0 |
| Cebuano | 4 | 4 | 0 | 0 | 0 | 0 |
| Total | 12 | 12 | 0 | 0 | 0 | 0 |

No high-priority misses occurred relative to these reference labels. This is agreement on a small invented, AI-assisted human-reviewed set, not independent blind validation, statistical reliability, or proof of safe real-world detection. Broader unseen examples and independent fluent review remain necessary. Coordinator review and manual workplace support remain essential.

## Execution and accounting evidence

- Existing model and detector adapter: `claude-haiku-5-5`. No implementation or limit changes were needed. No automatic retries.
- October 23: ten reserved attempts, 95600 microUSD. October 24: two reserved attempts, 19120 microUSD. Evaluation total: 114720 microUSD ($0.11472) reserved, not an invoice amount. Historical reservations were retained.
- Aggregate returned generation usage: 3913 input tokens and 1200 output tokens across twelve genuine predictions. This is not Codex usage or a billing receipt.
- Dataset SHA256: `c370bd361646fbebce8401b3807628a48548d0f759161942e929099219a614b9`.
- Prediction evidence: `output/release/workplace-reviewed-evaluation-c370bd361646fbebce8401b3807628a48548d0f759161942e929099219a614b9.jsonl`, twelve rows and twelve unique IDs. SHA256: `98d7a16d431dd84dac1e5cfb3449c6bbe07f9b02120a5a8d4f8c719ee85f246b`.
- Canonical ledger continuity mirror matches. Twelve stop-history archives are retained, canonical stop is restored, and the evaluator lock is absent. No further calls are scheduled.
- Existing software evidence remains 12/12 focused fake-transport tests and 315/315 backend tests from October 23; these were not rerun or represented as new tests today. Actual provider predictions are separate evidence.

No production writes, deployment, APK, emails, real student records, or account/billing settings changes. This completes this evaluation only, not hosted rollout or all PATHWAY acceptance work. See the October 23 report for the historical partial run.
