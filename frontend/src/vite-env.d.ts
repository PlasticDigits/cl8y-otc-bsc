/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_DEV_MODE: string;
  readonly VITE_OTC_CONTRACT: string;
  readonly VITE_OTC_CONTRACT_MAINNET: string;
  readonly VITE_BSC_RPC_URL: string;
  readonly VITE_BSC_CHAIN_ID: string;
  readonly VITE_CL8Y_TOKEN: string;
  readonly VITE_USDT_TOKEN: string;
  readonly VITE_MOCK_OWNER: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  Buffer: typeof import('buffer').Buffer;
  ethereum?: import('ethers').Eip1193Provider;
}
