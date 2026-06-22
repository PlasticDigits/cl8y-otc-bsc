/**
 * Constants for CL8Y OTC BSC Frontend
 */

export const BSC_RPC_URL = import.meta.env.VITE_BSC_RPC_URL || 'https://bsc-dataseed.binance.org/';
export const BSC_CHAIN_ID = parseInt(import.meta.env.VITE_BSC_CHAIN_ID || '56', 10);

export const BSC_NETWORK_CONFIG = {
  chainId: `0x${BSC_CHAIN_ID.toString(16)}`,
  chainName: 'Binance Smart Chain',
  nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
  rpcUrls: [BSC_RPC_URL],
  blockExplorerUrls: [
    BSC_CHAIN_ID === 56 ? 'https://bscscan.com' : 'https://testnet.bscscan.com',
  ],
};

export const BSC_EXPLORER_URL =
  BSC_CHAIN_ID === 56 ? 'https://bscscan.com' : 'https://testnet.bscscan.com';

export const CL8Y_TOKEN =
  import.meta.env.VITE_CL8Y_TOKEN || '0x8F452a1fdd388A45e1080992eFF051b4dd9048d2';

export const USDT_TOKEN =
  import.meta.env.VITE_USDT_TOKEN || '0x55d398326f99059fF775485246999027B3197955';

export const OTC_CONTRACT =
  import.meta.env.VITE_OTC_CONTRACT ||
  import.meta.env.VITE_OTC_CONTRACT_MAINNET ||
  (import.meta.env.VITE_DEV_MODE === 'true' ? '' : '0xa294ac50d84e733e19cc864f0926234f784cb16d');

export const TOKENS = {
  usdt: {
    symbol: 'USDT',
    decimals: 18,
    address: USDT_TOKEN,
  },
  cl8y: {
    symbol: 'CL8Y',
    decimals: 18,
    address: CL8Y_TOKEN,
  },
} as const;

/** USDT base units (18 dec) per 1 whole CL8Y. Default 0.70 USDT */
export const DEFAULT_RATE = '700000000000000000';

export const CL8Y_UNIT = 1_000_000_000_000_000_000n;

export const POLLING_INTERVAL = 10000;

export const DOC_LINKS = {
  contract: 'https://github.com/cl8y/cl8y-otc-bsc/blob/main/docs/contract.md',
  tokens: 'https://github.com/cl8y/cl8y-otc-bsc/blob/main/docs/tokens.md',
  architecture: 'https://github.com/cl8y/cl8y-otc-bsc/blob/main/docs/README.md',
} as const;

export const TOKEN_EXPLORER_URLS = {
  cl8y: `${BSC_EXPLORER_URL}/token/${CL8Y_TOKEN}`,
  usdt: `${BSC_EXPLORER_URL}/token/${USDT_TOKEN}`,
} as const;
