require("dotenv").config();

const path = require("path");
const express = require("express");
const { analyzeTransaction } = require("./detector");
const { parseLinks } = require("./linkParser");
const { getIntelSummary } = require("./intel");

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "..", "public")));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/intel", (_req, res) => {
  res.json(getIntelSummary());
});

app.post("/api/import-links", (req, res) => {
  const text = req.body?.text || "";
  const entries = parseLinks(text);
  res.json({
    count: entries.length,
    entries
  });
});

app.post("/api/analyze", async (req, res) => {
  try {
    const payload = req.body || {};
    const result = await analyzeTransaction(payload, {
      protectedContracts: process.env.PROTECTED_CONTRACTS
    });

    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post("/api/analyze-batch", async (req, res) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!items.length) {
      return res.status(400).json({ error: "Provide at least one transaction in items[]." });
    }

    if (items.length > 30) {
      return res
        .status(400)
        .json({ error: "Batch size too large for MVP. Max 30 items per request." });
    }

    const protectedContracts = req.body?.protectedContracts || process.env.PROTECTED_CONTRACTS;

    const results = await Promise.allSettled(
      items.map((item) => analyzeTransaction(item, { protectedContracts }))
    );

    const normalized = results.map((result, index) => {
      if (result.status === "fulfilled") {
        return {
          ok: true,
          result: result.value
        };
      }

      return {
        ok: false,
        txHash: items[index]?.txHash || null,
        error: result.reason?.message || "Unknown analysis error"
      };
    });

    const maliciousCount = normalized.filter(
      (row) => row.ok && row.result.verdict === "malicious"
    ).length;

    const suspiciousCount = normalized.filter(
      (row) => row.ok && row.result.verdict === "suspicious"
    ).length;

    res.json({
      total: normalized.length,
      maliciousCount,
      suspiciousCount,
      results: normalized
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`vibe-trx-detector running on http://localhost:${PORT}`);
});
