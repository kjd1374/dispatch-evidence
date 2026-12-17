# Dispatch K7

**A supplier accepted six of thirteen order lines. The acknowledgement got lost. Which of the other seven can you identify?**

[Open the interactive ledger](https://baljugalpi.spacev-7383.chatgpt.site/dispatch) · [한국어 실습](https://baljugalpi.spacev-7383.chatgpt.site/dispatch#ko) · [Source cards](cards) · [V5 image](proof/dispatch.v5) · [Receipt index](proof/index.json)

Open `index.html` locally to try it without a server or account. Select S01 to see two ledgers that produce the same report and disagree about that line. Answer a question, undo it, then change the queue state.

[![A row-by-column tally with three guaranteed acceptances, one candidate and nine holds. The first question asks whether S01 was accepted.](preview.png)](https://baljugalpi.spacev-7383.chatgpt.site/dispatch)

## Three decisions from the same tally

| Additional evidence | Ledgers | What follows |
| --- | ---: | --- |
| [Frozen queue](cards/02-frozen.md) | 6 | S08 is the only resend candidate. Skip S07, S09 and S13. Hold the other nine. |
| [A late write is possible](cards/03-moving.md) | 6 | No retries. S08 was absent at the cutoff, but can still arrive. |
| [A note claims S08 was accepted](cards/07-conflict.md) | 0 | Stop. Wave C, dock 4 and the note cannot all hold. |

[Dock 4 took all three of its slips](cards/04-forced.md), including S09. That exhausts wave C. S08 is therefore missing at the cutoff. The other three waves can fill the first three docks in six different ways. The possibilities carry no probability weights.

One question resolves S01 alone. To recover the whole ledger, three adaptive yes/no questions suffice in the worst case. A fixed checklist needs four. The tests evaluate every path and check all 286 fixed triples. See the [strategy](cards/06-budget.md).

## Run the checks

Use Node.js 22.13 or later with npm. No account, API token or model is needed. All records are fictional.

```sh
node --test test/*.test.mjs
npm ci --ignore-scripts --no-fund --no-audit
npm run check
npm run fresh
```

- The first command has no dependencies. A row-subset reference implementation cross-checks the bit-mask solver. Tests cover the opposite witnesses, minimal conflict and optimal query budgets.
- `check` rebuilds the V5 image, checks its bytes, recomputes all eight saved verification and citation outputs, mounts the image with a local stdio server, and compares each retrieved card to its exact source. It also checks the self-contained viewer against its inputs.
- `fresh` additionally exports, verifies and cites eight new bundles under `.local/replay-*/new`. Times and receipt IDs can change. The image pin and retrieved object IDs must stay fixed.
- Both runs add S14 at the previously empty A4 position in a scratch register. With all eight totals unchanged, S08 becomes ambiguous. The old receipt must fail against this different image.

The [replay script](tools/proof.mjs) uses `@knolo/box` 0.1.2, `@knolo/mcp` 0.2.4, `@knolo/cli` 6.2.11 and `@knolo/core` 6.2.4. It stages eight named Markdown files, disables every other scope and checks the export report. Machine-specific configuration and audit paths stay in `.local`. The [register](cards/01-register.md) is the single source of input data for the viewer and the tests.

## Recheck a single lookup

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify proof/04-forced.receipt.json --pack proof/dispatch.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite proof/04-forced.receipt.json --pack proof/dispatch.v5
```

| Field | Recorded value |
| --- | --- |
| SHA-256 | `2dbaac59f4592934f6a6ab7e1d8678e4297c203cbf35698a84382fe05c504d27` |
| State root | `sha256-4147035c03cdab34f1e37e4d5a6220e1299b22afe64a114312659768ea7b1116` |
| [Verified query](proof/04-forced.verify.json) | `qr_664a0af80a2944619c4a8480` · `record-and-replay` · `allow` |
| [Cited bundle](proof/04-forced.cite.json) | `sha256-b1597aaade7b0168dc7413b1cca59f286382d61c6a9e0b03e8c77075c5fac534` |

The receipt checks a lookup against the pinned image. It cannot establish supplier truth or authorize a retry. The [solver](engine.mjs) evaluates the stated assumptions separately. The viewer displays saved evidence and computes decisions locally. It never sends an order.

## Scope and license

A synthetic teaching example for [the Knolo challenge, Lane 3](https://github.com/HiveForensics-AI/knolo-core/issues/294). The small solver assumes binary, single-unit slips on one 4×4 grid, and caps adaptive planning at twelve feasible ledgers. It is unsuitable for partial quantities, cancellations or live fulfillment. [한국어 판단 기준](cards/08-korean.md).

The original cards, fixtures, application and proof artifacts are provided under [Apache-2.0](LICENSE). Built and tested with OpenAI Codex. No customer or supplier records are included.
