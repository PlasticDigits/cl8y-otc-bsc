import { useCallback, useEffect, useState } from 'react';
import { useWalletStore } from '../stores/wallet';
import { useBSCWallet } from './useBSCWallet';
import { useBSCWalletConnect } from './useBSCWalletConnect';
import { contractService } from '../services/contract';
import { TOKENS } from '../utils/constants';
import { disconnectWalletConnect } from '../services/bsc/walletconnect';

export function useWallet() {
  const store = useWalletStore();
  const metamask = useBSCWallet();
  const walletConnect = useBSCWalletConnect();
  const [hydrated, setHydrated] = useState(() => useWalletStore.persist.hasHydrated());

  useEffect(() => {
    if (hydrated) return;
    return useWalletStore.persist.onFinishHydration(() => setHydrated(true));
  }, [hydrated]);

  // Restore wallet session after page refresh (persist only saves connectionType)
  useEffect(() => {
    if (!hydrated || store.connected) return;

    const { connectionType } = store;

    if (connectionType === 'walletconnect') {
      if (walletConnect.address && walletConnect.provider && walletConnect.signer) {
        store.setConnected({
          address: walletConnect.address,
          signer: walletConnect.signer,
          provider: walletConnect.provider,
          connectionType: 'walletconnect',
        });
      }
      return;
    }

    if (connectionType === 'metamask' || connectionType === null) {
      if (metamask.address && metamask.provider && metamask.signer) {
        store.setConnected({
          address: metamask.address,
          signer: metamask.signer,
          provider: metamask.provider,
          connectionType: 'metamask',
        });
      }
    }
  }, [
    hydrated,
    store.connected,
    store.connectionType,
    metamask.address,
    metamask.provider,
    metamask.signer,
    walletConnect.address,
    walletConnect.provider,
    walletConnect.signer,
    store,
  ]);

  const refreshBalances = useCallback(async () => {
    if (!store.address) return;
    try {
      const [usdt, cl8y] = await Promise.all([
        contractService.getErc20Balance(TOKENS.usdt.address, store.address),
        contractService.getErc20Balance(TOKENS.cl8y.address, store.address),
      ]);
      store.setBalances({ usdt, cl8y });
    } catch (error) {
      console.error('Failed to refresh balances:', error);
    }
  }, [store.address, store.setBalances]);

  const connectMetaMask = useCallback(async () => {
    store.setConnecting(true);
    try {
      if (walletConnect.isConnected) await walletConnect.disconnect();
      const result = await metamask.connect();
      if (result) {
        store.setConnected({
          address: result.address,
          signer: result.signer,
          provider: result.provider,
          connectionType: 'metamask',
        });
      }
    } finally {
      store.setConnecting(false);
    }
  }, [metamask, walletConnect, store]);

  const connectWC = useCallback(async () => {
    store.setConnecting(true);
    try {
      if (metamask.isConnected) await metamask.disconnect();
      const result = await walletConnect.connect();
      if (result) {
        store.setConnected({
          address: result.address,
          signer: result.signer,
          provider: result.provider,
          connectionType: 'walletconnect',
        });
      }
    } finally {
      store.setConnecting(false);
    }
  }, [metamask, walletConnect, store]);

  const disconnect = useCallback(async () => {
    if (store.connectionType === 'walletconnect') {
      await disconnectWalletConnect();
    }
    await metamask.disconnect();
    store.disconnect();
  }, [store, metamask]);

  useEffect(() => {
    if (store.connected && store.address) {
      refreshBalances();
      const interval = setInterval(refreshBalances, 30000);
      return () => clearInterval(interval);
    }
  }, [store.connected, store.address, refreshBalances]);

  return {
    connected: store.connected,
    connecting: store.connecting,
    address: store.address,
    signer: store.signer,
    provider: store.provider,
    usdtBalance: store.usdtBalance,
    cl8yBalance: store.cl8yBalance,
    showWalletModal: store.showWalletModal,
    isMetaMaskAvailable: typeof window !== 'undefined' && !!window.ethereum,
    isCorrectNetwork: metamask.isCorrectNetwork || walletConnect.isCorrectNetwork,
    connectMetaMask,
    connectWC,
    disconnect,
    refreshBalances,
    setShowWalletModal: store.setShowWalletModal,
    error: metamask.error || walletConnect.error,
  };
}
