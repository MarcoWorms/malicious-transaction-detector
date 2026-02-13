#!/usr/bin/env node
/* eslint-disable no-console */
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT, "data");

const REPO_SOURCES = [
  {
    name: "DeFiHackLabs",
    url: "https://github.com/SunWeb3Sec/DeFiHackLabs/archive/refs/heads/main.tar.gz",
    folder: "DeFiHackLabs-main"
  },
  {
    name: "SolidityGuard",
    url: "https://github.com/alt-research/SolidityGuard/archive/refs/heads/main.tar.gz",
    folder: "SolidityGuard-main"
  }
];

const EXPLORER_TO_CHAIN = {
  "etherscan.io": "ethereum",
  "basescan.org": "base",
  "arbiscan.io": "arbitrum",
  "optimistic.etherscan.io": "optimism",
  "polygonscan.com": "polygon",
  "bscscan.com": "bsc",
  "ftmscan.com": "fantom",
  "snowtrace.io": "avalanche",
  "gnosisscan.io": "gnosis",
  "lineascan.build": "linea"
};

const EXPLORER_HOSTS_REGEX = Object.keys(EXPLORER_TO_CHAIN)
  .map((host) => host.replaceAll(".", "\\."))
  .join("|");

const URL_TX_REGEX = new RegExp(
  `https?://(${EXPLORER_HOSTS_REGEX})/tx/(0x[a-fA-F0-9]{64})[^\\s)]*`,
  "gi"
);

const HASH_REGEX = /0x[a-fA-F0-9]{64}/g;
const MALICIOUS_LINE_REGEX = /(attack|hack|exploit)\s*tx/i;

function run(command, cwd) {
  execSync(command, { cwd, stdio: "ignore" });
}

function walkFiles(dir, out = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (entry.name === ".git" || entry.name === "node_modules") continue;
      walkFiles(fullPath, out);
      continue;
    }

    out.push(fullPath);
  }

  return out;
}

function safeRead(filePath) {
  try {
    return fs.readFileSync(filePath, "utf8");
  } catch (_error) {
    return null;
  }
}

function upsert(map, entry) {
  const hashKey = entry.txHash.toLowerCase();
  const existing = map.get(hashKey);

  if (!existing) {
    map.set(hashKey, {
      txHash: hashKey,
      chain: entry.chain,
      confidence: entry.confidence,
      evidence: [entry.evidence],
      repos: [entry.repo]
    });
    return;
  }

  if (existing.chain === "unknown" && entry.chain !== "unknown") {
    existing.chain = entry.chain;
  }

  existing.confidence = Math.max(existing.confidence, entry.confidence);

  if (!existing.evidence.includes(entry.evidence)) {
    existing.evidence.push(entry.evidence);
  }

  if (!existing.repos.includes(entry.repo)) {
    existing.repos.push(entry.repo);
  }
}

function extractDeFiHackLabsIntel(repoRoot) {
  const map = new Map();
  const files = walkFiles(repoRoot);

  for (const filePath of files) {
    const text = safeRead(filePath);
    if (!text) continue;

    const relativePath = path.relative(repoRoot, filePath);

    for (const match of text.matchAll(URL_TX_REGEX)) {
      const domain = match[1].toLowerCase();
      const txHash = match[2].toLowerCase();
      const chain = EXPLORER_TO_CHAIN[domain] || "unknown";

      upsert(map, {
        txHash,
        chain,
        confidence: 0.9,
        evidence: `${relativePath} -> ${match[0]}`,
        repo: "DeFiHackLabs"
      });
    }

    const lines = text.split(/\r?\n/);
    for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
      const line = lines[lineIndex];
      if (!MALICIOUS_LINE_REGEX.test(line)) continue;

      const hashes = line.match(HASH_REGEX) || [];
      if (!hashes.length) continue;

      let chain = "unknown";
      for (const [host, mappedChain] of Object.entries(EXPLORER_TO_CHAIN)) {
        if (line.toLowerCase().includes(host)) {
          chain = mappedChain;
          break;
        }
      }

      for (const hash of hashes) {
        upsert(map, {
          txHash: hash.toLowerCase(),
          chain,
          confidence: 0.8,
          evidence: `${relativePath}:${lineIndex + 1} -> ${line.trim()}`,
          repo: "DeFiHackLabs"
        });
      }
    }
  }

  return map;
}

function extractSolidityGuardPatternRefs(repoRoot) {
  const patternsPath = path.join(
    repoRoot,
    "apps",
    "openclaw-skill",
    "references",
    "patterns.md"
  );

  const text = safeRead(patternsPath);
  if (!text) {
    return [];
  }

  const rows = [];

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("| ETH-")) continue;

    const parts = trimmed
      .split("|")
      .map((part) => part.trim())
      .filter(Boolean);

    if (parts.length < 4) continue;

    rows.push({
      id: parts[0],
      pattern: parts[1],
      severity: parts[2],
      detection: parts[3]
    });
  }

  return rows;
}

function main() {
  fs.mkdirSync(DATA_DIR, { recursive: true });

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "vibe-intel-"));

  try {
    for (const source of REPO_SOURCES) {
      const archivePath = path.join(tmpRoot, `${source.name}.tar.gz`);
      run(`curl -sSL ${source.url} -o ${archivePath}`, tmpRoot);
      run(`tar -xzf ${archivePath} -C ${tmpRoot}`, tmpRoot);
    }

    const defiRoot = path.join(tmpRoot, "DeFiHackLabs-main");
    const solidityGuardRoot = path.join(tmpRoot, "SolidityGuard-main");

    const intelMap = extractDeFiHackLabsIntel(defiRoot);
    const entries = Array.from(intelMap.values())
      .map((entry) => ({
        ...entry,
        evidence: entry.evidence.slice(0, 3)
      }))
      .sort((a, b) => a.txHash.localeCompare(b.txHash));

    const chainBreakdown = entries.reduce((acc, entry) => {
      acc[entry.chain] = (acc[entry.chain] || 0) + 1;
      return acc;
    }, {});

    const intelPayload = {
      generatedAt: new Date().toISOString(),
      source: "DeFiHackLabs",
      sourceUrl: "https://github.com/SunWeb3Sec/DeFiHackLabs",
      total: entries.length,
      chainBreakdown,
      entries
    };

    fs.writeFileSync(
      path.join(DATA_DIR, "known-malicious-txs.json"),
      `${JSON.stringify(intelPayload, null, 2)}\n`
    );

    const patterns = extractSolidityGuardPatternRefs(solidityGuardRoot);
    const patternPayload = {
      generatedAt: new Date().toISOString(),
      source: "SolidityGuard",
      sourceUrl: "https://github.com/alt-research/SolidityGuard",
      total: patterns.length,
      patterns
    };

    fs.writeFileSync(
      path.join(DATA_DIR, "solidityguard-patterns.json"),
      `${JSON.stringify(patternPayload, null, 2)}\n`
    );

    console.log(`Wrote ${entries.length} known malicious tx hashes.`);
    console.log(`Wrote ${patterns.length} SolidityGuard pattern references.`);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

main();
