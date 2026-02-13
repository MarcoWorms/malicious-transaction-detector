const {
  FLASHLOAN_EVENT_TOPICS,
  KNOWN_FLASHLOAN_POOLS,
  TORNADO_CONTRACTS
} = require("./constants");
const { getProvider } = require("./provider");
const { scoreSignals } = require("./scoring");
const {
  calculateMultiplier,
  normalizeAddressList,
  toBooleanOrNull,
  toNumberOrNull
} = require("./utils");
const {
  getPatternReferencesByKeywords,
  lookupKnownMalicious
} = require("./intel");

async function fetchOnchainContext(chain, txHash) {
  const provider = getProvider(chain);

  if (!provider) {
    return {
      tx: null,
      receipt: null,
      warning: `No RPC configured for ${chain}. Set ${chain.toUpperCase()}_RPC_URL in .env.`
    };
  }

  try {
    const [tx, receipt] = await Promise.all([
      provider.getTransaction(txHash),
      provider.getTransactionReceipt(txHash)
    ]);

    if (!tx || !receipt) {
      return {
        tx: null,
        receipt: null,
        warning: "Transaction not found on configured RPC."
      };
    }

    return { tx, receipt, warning: null };
  } catch (error) {
    return {
      tx: null,
      receipt: null,
      warning: `On-chain lookup failed: ${error.message}`
    };
  }
}

function inferSignals({ chain, tx, receipt, heuristics, protectedContracts }) {
  const logs = receipt?.logs || [];
  const logAddresses = Array.from(
    new Set(logs.map((log) => log.address.toLowerCase()))
  );

  const flashloanTopics = new Set(FLASHLOAN_EVENT_TOPICS);
  const topicMatches = logs.some(
    (log) => log.topics && log.topics[0] && flashloanTopics.has(log.topics[0].toLowerCase())
  );

  const lenderAddresses = new Set(
    (KNOWN_FLASHLOAN_POOLS[chain] || []).map((address) => address.toLowerCase())
  );

  const touchedFlashloanPool = logAddresses.some((address) =>
    lenderAddresses.has(address)
  );

  const tornadoAddresses = new Set(
    (TORNADO_CONTRACTS[chain] || []).map((address) => address.toLowerCase())
  );

  const txFrom = tx?.from?.toLowerCase();
  const txTo = tx?.to?.toLowerCase();

  const inferredTornadoMixing =
    (txFrom && tornadoAddresses.has(txFrom)) ||
    (txTo && tornadoAddresses.has(txTo)) ||
    logAddresses.some((address) => tornadoAddresses.has(address));

  const explicitTornado = toBooleanOrNull(heuristics.fundedFromTornadoCash);
  const explicitFlashLoan = toBooleanOrNull(heuristics.usesFlashLoan);

  const balanceBefore = toNumberOrNull(heuristics.balanceBefore);
  const balanceAfter = toNumberOrNull(heuristics.balanceAfter);
  const balanceGrowthMultiplier = calculateMultiplier(balanceBefore, balanceAfter);

  const protectedSet = normalizeAddressList(protectedContracts);
  const touchesProtectedContract =
    (txTo && protectedSet.has(txTo)) ||
    (txFrom && protectedSet.has(txFrom)) ||
    logAddresses.some((address) => protectedSet.has(address));

  const uniqueTouchedAddresses = new Set(logAddresses);
  if (txFrom) uniqueTouchedAddresses.add(txFrom);
  if (txTo) uniqueTouchedAddresses.add(txTo);

  const highProtocolFanout = uniqueTouchedAddresses.size >= 8;
  const highGasUsage = receipt?.gasUsed ? receipt.gasUsed >= 3000000n : false;
  const deployedContract = Boolean(receipt?.contractAddress);

  return {
    fundedFromTornadoCash:
      explicitTornado === true || (explicitTornado === null && inferredTornadoMixing),
    usesFlashLoan:
      explicitFlashLoan === true || (explicitFlashLoan === null && (topicMatches || touchedFlashloanPool)),
    balanceGrowthMultiplier,
    touchesProtectedContract,
    highProtocolFanout,
    highGasUsage,
    deployedContract,
    meta: {
      uniqueAddressCount: uniqueTouchedAddresses.size,
      touchedAddresses: Array.from(uniqueTouchedAddresses),
      topicMatchedFlashloanEvent: topicMatches,
      touchedKnownFlashloanPool: touchedFlashloanPool,
      inferredTornadoMixing
    }
  };
}

async function analyzeTransaction(input = {}, options = {}) {
  const txHash = input.txHash;
  const chain = String(input.chain || "ethereum").toLowerCase();

  if (!txHash || !/^0x[a-fA-F0-9]{64}$/.test(txHash)) {
    throw new Error("A valid transaction hash is required.");
  }

  const heuristics = input.heuristics || {};
  const protectedContracts =
    input.protectedContracts || options.protectedContracts || process.env.PROTECTED_CONTRACTS;
  const knownMalicious = lookupKnownMalicious(txHash);

  const onchain = await fetchOnchainContext(chain, txHash);
  const signals = inferSignals({
    chain,
    tx: onchain.tx,
    receipt: onchain.receipt,
    heuristics,
    protectedContracts
  });
  signals.knownMaliciousIntel = Boolean(knownMalicious);
  signals.knownMaliciousRepo = knownMalicious?.repos?.[0] || null;

  const scored = scoreSignals(signals);

  const patternKeywords = [];
  if (signals.usesFlashLoan) patternKeywords.push("flash loan");
  if (signals.highGasUsage) patternKeywords.push("gas");
  if (signals.highProtocolFanout) patternKeywords.push("cross-protocol");
  if (signals.balanceGrowthMultiplier && signals.balanceGrowthMultiplier >= 2) {
    patternKeywords.push("price");
    patternKeywords.push("oracle");
  }
  const patternRefs = getPatternReferencesByKeywords(patternKeywords);

  return {
    txHash,
    chain,
    verdict: scored.verdict,
    riskScore: scored.score,
    pauseRecommended: scored.pauseRecommended,
    findings: scored.findings,
    signals,
    context: {
      warning: onchain.warning,
      from: onchain.tx?.from || null,
      to: onchain.tx?.to || null,
      blockNumber: onchain.receipt?.blockNumber || null,
      gasUsed: onchain.receipt?.gasUsed ? onchain.receipt.gasUsed.toString() : null,
      status:
        onchain.receipt && typeof onchain.receipt.status !== "undefined"
          ? Number(onchain.receipt.status)
          : null
    },
    intel: {
      knownMaliciousMatch: knownMalicious
        ? {
            txHash: knownMalicious.txHash,
            chain: knownMalicious.chain,
            confidence: knownMalicious.confidence,
            repos: knownMalicious.repos
          }
        : null,
      patternReferences: patternRefs
    }
  };
}

module.exports = {
  analyzeTransaction
};
