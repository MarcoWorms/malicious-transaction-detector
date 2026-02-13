const { ethers } = require("ethers");
const { CHAIN_RPC_ENV, DEFAULT_RPC } = require("./constants");

const providerCache = new Map();

function resolveRpcUrl(chain) {
  const normalizedChain = String(chain || "ethereum").toLowerCase();
  const chainEnv = CHAIN_RPC_ENV[normalizedChain];

  if (chainEnv && process.env[chainEnv]) {
    return process.env[chainEnv];
  }

  if (normalizedChain === "ethereum" && process.env.RPC_URL) {
    return process.env.RPC_URL;
  }

  return DEFAULT_RPC[normalizedChain] || null;
}

function getProvider(chain) {
  const normalizedChain = String(chain || "ethereum").toLowerCase();

  if (providerCache.has(normalizedChain)) {
    return providerCache.get(normalizedChain);
  }

  const rpcUrl = resolveRpcUrl(normalizedChain);
  if (!rpcUrl) {
    providerCache.set(normalizedChain, null);
    return null;
  }

  const provider = new ethers.JsonRpcProvider(rpcUrl);
  providerCache.set(normalizedChain, provider);
  return provider;
}

module.exports = {
  getProvider,
  resolveRpcUrl
};
