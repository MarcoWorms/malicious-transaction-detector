# Vibe TRX Detector (MVP)

Transaction risk scorer for exploit response. Input a tx hash, get `verdict`, `riskScore`, and `pauseRecommended`.

Uses:
- [DeFiHackLabs](https://github.com/SunWeb3Sec/DeFiHackLabs) for known malicious tx hashes.
- [SolidityGuard](https://github.com/alt-research/SolidityGuard) for pattern references.

## Analysis Flow (Linear)

For `POST /api/analyze`, this is the exact order:

1. Validate input: require `txHash`; default `chain=ethereum`; read optional manual heuristics.
2. Known-malicious lookup: check `data/known-malicious-txs.json` by hash.
3. On-chain fetch: try `tx` + `receipt` via chain RPC; continue even if RPC is missing/fails.
4. Build signals:
- `knownMaliciousIntel`
- `fundedFromTornadoCash`
- `usesFlashLoan`
- `balanceGrowthMultiplier`
- `touchesProtectedContract`
- `highProtocolFanout`
- `highGasUsage`
- `deployedContract`
5. Score signals with weights (below).
6. Map score to verdict:
- `>=70` -> `malicious`
- `45-69` -> `suspicious`
- `<45` -> `benign`
7. Decide pause:
- `malicious` -> pause
- `suspicious` -> pause only if protected contract was touched
- `benign` -> no pause
8. Return `verdict`, `riskScore`, `pauseRecommended`, `findings`, `signals`, `context`, `intel`.

Code path:
- `/Users/worms/Documents/vibe-trx-detector/src/server.js` -> `/api/analyze`
- `/Users/worms/Documents/vibe-trx-detector/src/detector.js` -> analysis pipeline
- `/Users/worms/Documents/vibe-trx-detector/src/intel.js` -> intel lookup
- `/Users/worms/Documents/vibe-trx-detector/src/scoring.js` -> scoring + verdict

## Scoring Weights

- known malicious hash: `+100`
- Tornado/mixer signal: `+30`
- flashloan signal: `+25`
- balance growth `>=5x`: `+25`
- balance growth `>=2x`: `+12`
- touches protected contract: `+20`
- high address fanout: `+10`
- high gas usage: `+8`
- deployed contract: `+8`
- 3+ triggered findings bonus: `+10`

## Run

```bash
npm install
cp .env.example .env
npm run refresh:intel
npm run dev
```

Open [http://localhost:3001](http://localhost:3001).

## Required Config

In `.env`, set RPCs you care about (`ETH_RPC_URL`/`RPC_URL`, `BSC_RPC_URL`, etc.).

Optional:
- `PROTECTED_CONTRACTS=0xabc...,0xdef...` for pause decisions tied to your contracts.

## Endpoints

- `POST /api/import-links` -> extract tx hashes from text/links
- `POST /api/analyze` -> analyze one tx
- `POST /api/analyze-batch` -> analyze up to 30 txs
- `GET /api/intel` -> intel dataset summary

## Refresh Intel

```bash
npm run refresh:intel
```

This regenerates:
- `/Users/worms/Documents/vibe-trx-detector/data/known-malicious-txs.json`
- `/Users/worms/Documents/vibe-trx-detector/data/solidityguard-patterns.json`
