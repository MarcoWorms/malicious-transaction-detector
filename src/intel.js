const fs = require("fs");
const path = require("path");

const DATA_FILE = path.join(__dirname, "..", "data", "known-malicious-txs.json");
const PATTERN_FILE = path.join(__dirname, "..", "data", "solidityguard-patterns.json");

let cachedIntel = null;
let cachedPatterns = null;

function safeReadJson(filePath) {
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    return JSON.parse(raw);
  } catch (_error) {
    return null;
  }
}

function loadIntel() {
  if (cachedIntel) {
    return cachedIntel;
  }

  const payload = safeReadJson(DATA_FILE);
  const entries = Array.isArray(payload?.entries) ? payload.entries : [];

  const map = new Map();
  for (const entry of entries) {
    const txHash = String(entry.txHash || "").toLowerCase();
    if (!/^0x[a-f0-9]{64}$/.test(txHash)) continue;

    map.set(txHash, {
      txHash,
      chain: String(entry.chain || "unknown").toLowerCase(),
      confidence: Number(entry.confidence || 0.7),
      repos: Array.isArray(entry.repos) ? entry.repos : [],
      evidence: Array.isArray(entry.evidence) ? entry.evidence : []
    });
  }

  cachedIntel = {
    generatedAt: payload?.generatedAt || null,
    source: payload?.source || "unknown",
    sourceUrl: payload?.sourceUrl || null,
    total: map.size,
    chainBreakdown: payload?.chainBreakdown || {},
    map
  };

  return cachedIntel;
}

function loadPatterns() {
  if (cachedPatterns) {
    return cachedPatterns;
  }

  const payload = safeReadJson(PATTERN_FILE);
  cachedPatterns = {
    generatedAt: payload?.generatedAt || null,
    source: payload?.source || "unknown",
    sourceUrl: payload?.sourceUrl || null,
    total: Number(payload?.total || 0),
    patterns: Array.isArray(payload?.patterns) ? payload.patterns : []
  };

  return cachedPatterns;
}

function lookupKnownMalicious(txHash) {
  if (!txHash) return null;
  const normalized = String(txHash).toLowerCase();

  const intel = loadIntel();
  return intel.map.get(normalized) || null;
}

function getIntelSummary() {
  const intel = loadIntel();
  const patternInfo = loadPatterns();

  return {
    generatedAt: intel.generatedAt,
    totalKnownMaliciousTxs: intel.total,
    chainBreakdown: intel.chainBreakdown,
    sources: [
      {
        source: intel.source,
        sourceUrl: intel.sourceUrl
      },
      {
        source: patternInfo.source,
        sourceUrl: patternInfo.sourceUrl,
        totalPatterns: patternInfo.total
      }
    ]
  };
}

function getPatternReferencesByKeywords(keywords = []) {
  const lowerKeywords = keywords.map((keyword) => keyword.toLowerCase());
  const patterns = loadPatterns().patterns;

  return patterns
    .filter((pattern) => {
      const haystack = `${pattern.pattern} ${pattern.detection}`.toLowerCase();
      return lowerKeywords.some((keyword) => haystack.includes(keyword));
    })
    .slice(0, 6)
    .map((pattern) => ({
      id: pattern.id,
      pattern: pattern.pattern,
      severity: pattern.severity
    }));
}

function resetIntelCache() {
  cachedIntel = null;
  cachedPatterns = null;
}

module.exports = {
  getIntelSummary,
  getPatternReferencesByKeywords,
  lookupKnownMalicious,
  resetIntelCache
};
