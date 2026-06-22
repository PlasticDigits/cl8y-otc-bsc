import { useEffect, useCallback, useSyncExternalStore } from 'react';
import { ethers } from 'ethers';
import {
  connectWalletConnect,
  disconnectWalletConnect,
  createEIP1193Provider,
} from '@/services/bsc/walletconnect';
import { getUniversalConnector } from '@/config/walletconnect';
import { useWalletStore } from '@/stores/wallet';
import { BSC_CHAIN_ID } from '@/utils/constants';

interface WCConnection {
  address: string;
  provider: ethers.BrowserProvider;
  signer: ethers.JsonRpcSigner;
}

interface WCState {
  address: string | null;
  provider: ethers.BrowserProvider | null;
  signer: ethers.JsonRpcSigner | null;
  chainId: number | null;
  isConnecting: boolean;
  error: string | null;
}

const wcState: WCState = {
  address: null,
  provider: null,
  signer: null,
  chainId: null,
  isConnecting: false,
  error: null,
};

const subscribers = new Set<() => void>();

function emit() {
  subscribers.forEach((fn) => fn());
}

function setWCState(partial: Partial<WCState>) {
  Object.assign(wcState, partial);
  emit();
}

function subscribeWC(callback: () => void) {
  subscribers.add(callback);
  return () => subscribers.delete(callback);
}

function getWCSnapshot(): WCState {
  return wcState;
}

let lifecycleStarted = false;

function initWalletConnectLifecycle() {
  if (lifecycleStarted) return;
  lifecycleStarted = true;

  void (async () => {
    try {
      const universalConnector = await getUniversalConnector();
      const session = universalConnector.provider.session;

      if (session) {
        const accounts = session.namespaces.eip155?.accounts || [];
        if (accounts.length > 0) {
          const addr = accounts[0].split(':')[2];
          if (addr) {
            const eip1193Provider = createEIP1193Provider(universalConnector);
            const prov = new ethers.BrowserProvider(eip1193Provider);
            const sig = await prov.getSigner(addr);
            const network = await prov.getNetwork();
            setWCState({
              address: addr,
              provider: prov,
              signer: sig,
              chainId: Number(network.chainId),
            });
            useWalletStore.getState().setConnected({
              address: addr,
              signer: sig,
              provider: prov,
              connectionType: 'walletconnect',
            });
          }
        }
      }

      const handleSessionDelete = () => {
        void disconnectWCInternal();
        if (useWalletStore.getState().connectionType === 'walletconnect') {
          useWalletStore.getState().disconnect();
        }
      };

      const handleAccountsChanged = (accounts: string[]) => {
        if (accounts.length > 0) {
          const account = accounts[0];
          const addr = account.includes(':') ? account.split(':')[2] : account;
          setWCState({ address: addr });
        } else {
          void disconnectWCInternal();
        }
      };

      const handleChainChanged = () => {
        window.location.reload();
      };

      universalConnector.provider.on('session_delete', handleSessionDelete);
      universalConnector.provider.on('accountsChanged', handleAccountsChanged);
      universalConnector.provider.on('chainChanged', handleChainChanged);
    } catch {
      // Ignore init errors
    }
  })();
}

async function disconnectWCInternal() {
  setWCState({
    address: null,
    provider: null,
    signer: null,
    chainId: null,
    error: null,
  });
  await disconnectWalletConnect();
}

export function useBSCWalletConnect() {
  const state = useSyncExternalStore(subscribeWC, getWCSnapshot, getWCSnapshot);

  useEffect(() => {
    initWalletConnectLifecycle();
  }, []);

  const connect = useCallback(async (): Promise<WCConnection | null> => {
    setWCState({ isConnecting: true, error: null });
    try {
      const { address: addr, provider: prov, signer: sig } = await connectWalletConnect();
      const network = await prov.getNetwork();
      setWCState({
        address: addr,
        provider: prov,
        signer: sig,
        chainId: Number(network.chainId),
        isConnecting: false,
      });
      return { address: addr, provider: prov, signer: sig };
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to connect WalletConnect';
      setWCState({ error: errorMessage, isConnecting: false });
      return null;
    }
  }, []);

  const disconnect = useCallback(async () => {
    await disconnectWCInternal();
  }, []);

  const isCorrectNetwork = state.chainId === BSC_CHAIN_ID;

  return {
    address: state.address,
    provider: state.provider,
    signer: state.signer,
    chainId: state.chainId,
    isConnected: !!state.address && !!state.signer,
    isCorrectNetwork,
    isConnecting: state.isConnecting,
    error: state.error,
    connect,
    disconnect,
  };
}
