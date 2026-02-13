const SCORE_WEIGHTS = {
  knownMaliciousIntel: 100,
  fundedFromTornadoCash: 30,
  usesFlashLoan: 25,
  balanceGrowthMedium: 12,
  balanceGrowthHigh: 25,
  touchesProtectedContract: 20,
  highProtocolFanout: 10,
  highGasUsage: 8,
  deployedContract: 8,
  stackedSignalsBonus: 10
};

function scoreSignals(signals) {
  const findings = [];
  let score = 0;

  if (signals.knownMaliciousIntel) {
    score += SCORE_WEIGHTS.knownMaliciousIntel;
    const repoLabel = signals.knownMaliciousRepo
      ? ` in ${signals.knownMaliciousRepo}`
      : "";
    findings.push({
      key: "knownMaliciousIntel",
      severity: "critical",
      description: `Transaction hash matches known exploit intelligence${repoLabel}.`
    });
  }

  if (signals.fundedFromTornadoCash) {
    score += SCORE_WEIGHTS.fundedFromTornadoCash;
    findings.push({
      key: "fundedFromTornadoCash",
      severity: "high",
      description: "Funds appear to originate from Tornado Cash or sanctioned mixers."
    });
  }

  if (signals.usesFlashLoan) {
    score += SCORE_WEIGHTS.usesFlashLoan;
    findings.push({
      key: "usesFlashLoan",
      severity: "high",
      description: "Flashloan pattern detected."
    });
  }

  if (Number.isFinite(signals.balanceGrowthMultiplier)) {
    if (signals.balanceGrowthMultiplier >= 5) {
      score += SCORE_WEIGHTS.balanceGrowthHigh;
      findings.push({
        key: "balanceGrowthHigh",
        severity: "high",
        description: `Balance growth is unusually high (${signals.balanceGrowthMultiplier.toFixed(2)}x).`
      });
    } else if (signals.balanceGrowthMultiplier >= 2) {
      score += SCORE_WEIGHTS.balanceGrowthMedium;
      findings.push({
        key: "balanceGrowthMedium",
        severity: "medium",
        description: `Balance growth is elevated (${signals.balanceGrowthMultiplier.toFixed(2)}x).`
      });
    }
  }

  if (signals.touchesProtectedContract) {
    score += SCORE_WEIGHTS.touchesProtectedContract;
    findings.push({
      key: "touchesProtectedContract",
      severity: "high",
      description: "Transaction touches a protected contract in your critical system."
    });
  }

  if (signals.highProtocolFanout) {
    score += SCORE_WEIGHTS.highProtocolFanout;
    findings.push({
      key: "highProtocolFanout",
      severity: "medium",
      description: "Transaction fans out across many protocol addresses in one execution path."
    });
  }

  if (signals.highGasUsage) {
    score += SCORE_WEIGHTS.highGasUsage;
    findings.push({
      key: "highGasUsage",
      severity: "medium",
      description: "Gas usage is unusually high for a single transaction."
    });
  }

  if (signals.deployedContract) {
    score += SCORE_WEIGHTS.deployedContract;
    findings.push({
      key: "deployedContract",
      severity: "low",
      description: "Transaction deployed a contract, often used in one-shot exploit paths."
    });
  }

  const positiveSignals = findings.length;
  if (positiveSignals >= 3) {
    score += SCORE_WEIGHTS.stackedSignalsBonus;
    findings.push({
      key: "stackedSignals",
      severity: "high",
      description: "Multiple independent risk signals triggered together."
    });
  }

  let verdict = "benign";
  if (score >= 70) {
    verdict = "malicious";
  } else if (score >= 45) {
    verdict = "suspicious";
  }

  const pauseRecommended =
    verdict === "malicious" ||
    (verdict === "suspicious" && signals.touchesProtectedContract);

  return {
    score,
    verdict,
    pauseRecommended,
    findings
  };
}

module.exports = {
  SCORE_WEIGHTS,
  scoreSignals
};
