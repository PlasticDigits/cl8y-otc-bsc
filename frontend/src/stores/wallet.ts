import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ethers } from 'ethers';

export type WalletConnectionType = 'metamask' | 'walletconnect' | 'dev';

interface WalletState {
  connected: boolean;
  connecting: boolean;
  address: string | null;
  signer: ethers.JsonRpcSigner | null;
  provider: ethers.BrowserProvider | null;
  connectionType: WalletConnectionType | null;
  usdtBalance: string;
  cl8yBalance: string;
  showWalletModal: boolean;
  setConnected: (params: {
    address: string;
    signer: ethers.JsonRpcSigner;
    provider: ethers.BrowserProvider;
    connectionType: WalletConnectionType;
  }) => void;
  setBalances: (balances: { usdt: string; cl8y: string }) => void;
  setConnecting: (connecting: boolean) => void;
  setShowWalletModal: (show: boolean) => void;
  disconnect: () => void;
}

export const useWalletStore = create<WalletState>()(
  persist(
    (set) => ({
      connected: false,
      connecting: false,
      address: null,
      signer: null,
      provider: null,
      connectionType: null,
      usdtBalance: '0',
      cl8yBalance: '0',
      showWalletModal: false,
      setConnected: ({ address, signer, provider, connectionType }) =>
        set({
          connected: true,
          connecting: false,
          address,
          signer,
          provider,
          connectionType,
        }),
      setBalances: ({ usdt, cl8y }) => set({ usdtBalance: usdt, cl8yBalance: cl8y }),
      setConnecting: (connecting) => set({ connecting }),
      setShowWalletModal: (show) => set({ showWalletModal: show }),
      disconnect: () =>
        set({
          connected: false,
          connecting: false,
          address: null,
          signer: null,
          provider: null,
          connectionType: null,
          usdtBalance: '0',
          cl8yBalance: '0',
        }),
    }),
    {
      name: 'cl8y-otc-bsc-wallet',
      partialize: (state) => ({
        connectionType: state.connectionType,
      }),
    }
  )
);
