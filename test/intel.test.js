const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getIntelSummary,
  lookupKnownMalicious,
  resetIntelCache
} = require("../src/intel");

test("intel summary exposes loaded malicious tx dataset", () => {
  resetIntelCache();
  const summary = getIntelSummary();

  assert.ok(summary.totalKnownMaliciousTxs > 0);
  assert.ok(summary.sources.some((source) => source.source === "DeFiHackLabs"));
});

test("known hash lookup returns an intel record", () => {
  const summary = getIntelSummary();
  assert.ok(summary.totalKnownMaliciousTxs > 0);

  // Stable exploit tx from DeFiHackLabs corpus.
  const txHash = "0x603b2bbe2a7d0877b22531735ff686a7caad866f6c0435c37b7b49e4bfd9a36c";
  const match = lookupKnownMalicious(txHash);

  assert.ok(match);
  assert.equal(match.txHash, txHash);
});
