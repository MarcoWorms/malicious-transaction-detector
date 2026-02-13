const linksInput = document.getElementById("linksInput");
const intelSummary = document.getElementById("intelSummary");
const importLinksBtn = document.getElementById("importLinksBtn");
const analyzeImportedBtn = document.getElementById("analyzeImportedBtn");
const importSummary = document.getElementById("importSummary");
const importedTable = document.getElementById("importedTable");
const importedTbody = document.getElementById("importedTbody");

const txHashInput = document.getElementById("txHashInput");
const chainInput = document.getElementById("chainInput");
const tcInput = document.getElementById("tcInput");
const flashloanInput = document.getElementById("flashloanInput");
const balanceBeforeInput = document.getElementById("balanceBeforeInput");
const balanceAfterInput = document.getElementById("balanceAfterInput");

const analyzeBtn = document.getElementById("analyzeBtn");
const resultBox = document.getElementById("resultBox");

let importedEntries = [];

async function postJson(url, payload) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }

  return data;
}

async function loadIntelSummary() {
  try {
    const response = await fetch("/api/intel");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Unable to load intel");

    intelSummary.textContent = `Threat intel: ${data.totalKnownMaliciousTxs} known malicious txs (${Object.keys(
      data.chainBreakdown || {}
    ).length} chains)`;
  } catch (error) {
    intelSummary.textContent = `Threat intel unavailable: ${error.message}`;
  }
}

function parseOptionalBoolean(rawValue) {
  if (rawValue === "true") return true;
  if (rawValue === "false") return false;
  return null;
}

function asNullableNumber(value) {
  if (!value && value !== 0) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function setResultLoading(message) {
  resultBox.classList.remove("empty");
  resultBox.innerHTML = `<em>${message}</em>`;
}

function renderSingleResult(result) {
  const findings = result.findings.length
    ? result.findings.map((item) => `- ${item.description}`).join("\n")
    : "- No high-risk signals triggered.";

  const badgeClass = result.verdict;
  const warningLine = result.context.warning ? `\nWarning: ${result.context.warning}` : "";
  const intelMatch = result.intel?.knownMaliciousMatch
    ? `\nKnown Exploit Intel: match (confidence ${result.intel.knownMaliciousMatch.confidence})`
    : "\nKnown Exploit Intel: no direct match";
  const patternRefs =
    Array.isArray(result.intel?.patternReferences) && result.intel.patternReferences.length
      ? `\nPattern Refs: ${result.intel.patternReferences
          .map((row) => `${row.id} ${row.pattern}`)
          .join(", ")}`
      : "";

  resultBox.classList.remove("empty");
  resultBox.innerHTML = [
    `<span class="badge ${badgeClass}">${result.verdict.toUpperCase()}</span>`,
    `Risk Score: ${result.riskScore}`,
    `Pause Recommended: ${result.pauseRecommended ? "YES" : "NO"}`,
    "",
    "Findings:",
    findings,
    warningLine,
    intelMatch,
    patternRefs
  ].join("\n");
}

function renderBatchResult(data) {
  const lines = [
    `Analyzed: ${data.total}`,
    `Malicious: ${data.maliciousCount}`,
    `Suspicious: ${data.suspiciousCount}`,
    "",
    "Results:"
  ];

  data.results.forEach((row) => {
    if (!row.ok) {
      lines.push(`- ${row.txHash || "unknown"}: ERROR (${row.error})`);
      return;
    }

    const { txHash, verdict, riskScore, pauseRecommended } = row.result;
    lines.push(
      `- ${txHash}: ${verdict.toUpperCase()} (score ${riskScore}) pause=${pauseRecommended ? "yes" : "no"}`
    );
  });

  resultBox.classList.remove("empty");
  resultBox.textContent = lines.join("\n");
}

function renderImported() {
  importedTbody.innerHTML = "";

  if (!importedEntries.length) {
    importedTable.classList.add("hidden");
    return;
  }

  importedEntries.forEach((entry) => {
    const row = document.createElement("tr");
    const chainCell = document.createElement("td");
    chainCell.textContent = entry.chain;

    const hashCell = document.createElement("td");
    const code = document.createElement("code");
    code.textContent = entry.txHash;
    hashCell.appendChild(code);

    const sourceCell = document.createElement("td");
    if (entry.source === "manual") {
      sourceCell.textContent = "manual";
    } else {
      const anchor = document.createElement("a");
      anchor.href = entry.source;
      anchor.target = "_blank";
      anchor.rel = "noreferrer";
      anchor.textContent = "source";
      sourceCell.appendChild(anchor);
    }

    row.appendChild(chainCell);
    row.appendChild(hashCell);
    row.appendChild(sourceCell);
    importedTbody.appendChild(row);
  });

  importedTable.classList.remove("hidden");
}

importLinksBtn.addEventListener("click", async () => {
  try {
    const text = linksInput.value.trim();
    if (!text) {
      importSummary.textContent = "Paste one or more links first.";
      return;
    }

    const data = await postJson("/api/import-links", { text });
    importedEntries = data.entries;

    importSummary.textContent = `Imported ${data.count} transaction(s).`;
    renderImported();

    if (importedEntries.length) {
      txHashInput.value = importedEntries[0].txHash;
      chainInput.value = importedEntries[0].chain;
    }
  } catch (error) {
    importSummary.textContent = `Import failed: ${error.message}`;
  }
});

analyzeImportedBtn.addEventListener("click", async () => {
  try {
    if (!importedEntries.length) {
      importSummary.textContent = "No imported transactions to analyze.";
      return;
    }

    setResultLoading("Analyzing imported transactions...");

    const items = importedEntries.map((entry) => ({
      txHash: entry.txHash,
      chain: entry.chain,
      heuristics: {
        fundedFromTornadoCash: parseOptionalBoolean(tcInput.value),
        usesFlashLoan: parseOptionalBoolean(flashloanInput.value),
        balanceBefore: asNullableNumber(balanceBeforeInput.value),
        balanceAfter: asNullableNumber(balanceAfterInput.value)
      }
    }));

    const data = await postJson("/api/analyze-batch", { items });
    renderBatchResult(data);
  } catch (error) {
    resultBox.textContent = `Batch analysis failed: ${error.message}`;
  }
});

analyzeBtn.addEventListener("click", async () => {
  try {
    const txHash = txHashInput.value.trim();
    if (!txHash) {
      resultBox.textContent = "Transaction hash is required.";
      return;
    }

    setResultLoading("Analyzing transaction...");

    const payload = {
      txHash,
      chain: chainInput.value,
      heuristics: {
        fundedFromTornadoCash: parseOptionalBoolean(tcInput.value),
        usesFlashLoan: parseOptionalBoolean(flashloanInput.value),
        balanceBefore: asNullableNumber(balanceBeforeInput.value),
        balanceAfter: asNullableNumber(balanceAfterInput.value)
      }
    };

    const result = await postJson("/api/analyze", payload);
    renderSingleResult(result);
  } catch (error) {
    resultBox.textContent = `Analysis failed: ${error.message}`;
  }
});

loadIntelSummary();
