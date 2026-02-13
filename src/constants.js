const { ethers } = require("ethers");

const CHAIN_RPC_ENV = {
  ethereum: "ETH_RPC_URL",
  bsc: "BSC_RPC_URL",
  base: "BASE_RPC_URL",
  arbitrum: "ARBITRUM_RPC_URL",
  optimism: "OPTIMISM_RPC_URL",
  polygon: "POLYGON_RPC_URL",
  avalanche: "AVALANCHE_RPC_URL",
  fantom: "FANTOM_RPC_URL",
  gnosis: "GNOSIS_RPC_URL",
  linea: "LINEA_RPC_URL"
};

const DEFAULT_RPC = {
  ethereum: "https://cloudflare-eth.com"
};

const TORNADO_CONTRACTS = {
  ethereum: [
    "0xD90E2f925DA726b50C4Ed8D0Fb90Ad053324F31b",
    "0x47CE0c6eD10F0328855e3c30bA14D9fBe9A47D92",
    "0x910Cbd523D972eD5fA129277BaCafcF36fE1C29",
    "0xA160cdAB225685dA1d56aa342Ad8841c3b53f291",
    "0xD96f2B1c14Db8458374d9Aca76E26c3D18364307",
    "0x23773E65ed146A459791799d01336DB287f25334",
    "0x4736dCf1b7A3d580672CcE6E7c65cd5cc9cFbA9D",
    "0xD691F27f38B395864Ea86Cfc7253969B409c362d",
    "0xA5C2254e4253490C54cef0a4347fddb8f75A4998",
    "0x1356c899D8C9467C7Fb7CbeF1fE511FA4d8d1008"
  ]
};

const FLASHLOAN_EVENT_SIGNATURES = [
  "FlashLoan(address,address,address,uint256,uint256,uint16)",
  "FlashLoan(address,address,address,uint256,uint8,uint256,uint16)",
  "FlashLoan(address,address,uint256,uint256)",
  "Flash(address,address,uint256,uint256,uint256,uint256)",
  "Loan(address,address,uint256,uint256)"
];

const FLASHLOAN_EVENT_TOPICS = FLASHLOAN_EVENT_SIGNATURES.map((signature) =>
  ethers.id(signature).toLowerCase()
);

const KNOWN_FLASHLOAN_POOLS = {
  ethereum: [
    "0x7d2768de32b0b80b7a3454c06bdacac94a69ddc7", // Aave v2 pool
    "0x87870bca3f3fd6335c3f4ce8392d69350b4fa4e2", // Aave v3 pool
    "0xba12222222228d8ba445958a75a0704d566bf2c8", // Balancer vault
    "0xbcca60bb61934080951369a648fb03df4f96263c" // Aave v2 USDC lending pool
  ]
};

module.exports = {
  CHAIN_RPC_ENV,
  DEFAULT_RPC,
  FLASHLOAN_EVENT_TOPICS,
  KNOWN_FLASHLOAN_POOLS,
  TORNADO_CONTRACTS
};
