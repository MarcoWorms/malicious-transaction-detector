const test = require("node:test");
const assert = require("node:assert/strict");
const { scoreSignals } = require("../src/scoring");

test("marks high stacked signals as malicious and recommends pause", () => {
  const result = scoreSignals({
    fundedFromTornadoCash: true,
    usesFlashLoan: true,
    balanceGrowthMultiplier: 8,
    touchesProtectedContract: true,
    highProtocolFanout: false,
    highGasUsage: false,
    deployedContract: false
  });

  assert.equal(result.verdict, "malicious");
  assert.equal(result.pauseRecommended, true);
  assert.ok(result.score >= 70);
});

test("flags suspicious only if protected contract is touched for pause", () => {
  const result = scoreSignals({
    fundedFromTornadoCash: false,
    usesFlashLoan: true,
    balanceGrowthMultiplier: 2.3,
    touchesProtectedContract: false,
    highProtocolFanout: true,
    highGasUsage: false,
    deployedContract: false
  });

  assert.equal(result.verdict, "suspicious");
  assert.equal(result.pauseRecommended, false);
});

test("keeps low-signal transaction benign", () => {
  const result = scoreSignals({
    fundedFromTornadoCash: false,
    usesFlashLoan: false,
    balanceGrowthMultiplier: 1.1,
    touchesProtectedContract: false,
    highProtocolFanout: false,
    highGasUsage: false,
    deployedContract: false
  });

  assert.equal(result.verdict, "benign");
  assert.equal(result.pauseRecommended, false);
  assert.equal(result.findings.length, 0);
});

test("known malicious intel immediately marks transaction as malicious", () => {
  const result = scoreSignals({
    knownMaliciousIntel: true,
    knownMaliciousRepo: "DeFiHackLabs",
    fundedFromTornadoCash: false,
    usesFlashLoan: false,
    balanceGrowthMultiplier: null,
    touchesProtectedContract: false,
    highProtocolFanout: false,
    highGasUsage: false,
    deployedContract: false
  });

  assert.equal(result.verdict, "malicious");
  assert.equal(result.pauseRecommended, true);
  assert.ok(result.findings.some((finding) => finding.key === "knownMaliciousIntel"));
});
