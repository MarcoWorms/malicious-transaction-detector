const TX_HASH_REGEX = /0x[a-fA-F0-9]{64}/g;
const URL_REGEX = /https?:\/\/[^\s]+/g;

function inferChainFromUrl(url) {
  const lower = url.toLowerCase();

  if (lower.includes("bscscan.com")) return "bsc";
  if (lower.includes("basescan.org")) return "base";
  if (lower.includes("arbiscan.io")) return "arbitrum";
  if (lower.includes("optimistic.etherscan.io") || lower.includes("optimism")) {
    return "optimism";
  }
  if (lower.includes("polygonscan.com")) return "polygon";
  if (lower.includes("snowtrace.io")) return "avalanche";
  if (lower.includes("ftmscan.com")) return "fantom";
  if (lower.includes("gnosisscan.io")) return "gnosis";
  if (lower.includes("lineascan.build")) return "linea";
  if (lower.includes("etherscan.io")) return "ethereum";

  return "ethereum";
}

function parseLinks(text) {
  if (!text || typeof text !== "string") {
    return [];
  }

  const urls = text.match(URL_REGEX) || [];
  const seen = new Set();
  const parsed = [];

  for (const url of urls) {
    const hashes = url.match(TX_HASH_REGEX) || [];
    for (const txHash of hashes) {
      const chain = inferChainFromUrl(url);
      const key = `${chain}:${txHash.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      parsed.push({ txHash, chain, source: url });
    }
  }

  // Also accept bare hashes pasted without links.
  const bareHashes = text.match(TX_HASH_REGEX) || [];
  for (const txHash of bareHashes) {
    const key = `ethereum:${txHash.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    parsed.push({ txHash, chain: "ethereum", source: "manual" });
  }

  return parsed;
}

module.exports = {
  parseLinks
};
