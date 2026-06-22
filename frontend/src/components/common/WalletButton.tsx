import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useWallet } from '../../hooks/useWallet';
import { formatAddress, formatAmount } from '../../utils/format';
import { TOKENS } from '../../utils/constants';

export function WalletButton() {
  const {
    connected,
    connecting,
    address,
    usdtBalance,
    cl8yBalance,
    isMetaMaskAvailable,
    showWalletModal,
    connectMetaMask,
    connectWC,
    disconnect,
    setShowWalletModal,
    error,
  } = useWallet();

  const [showDropdown, setShowDropdown] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const closeModal = useCallback(() => {
    setShowWalletModal(false);
    setLocalError(null);
  }, [setShowWalletModal]);

  useEffect(() => {
    if (!showWalletModal) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeModal();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [showWalletModal, closeModal]);

  const handleConnect = async (type: 'metamask' | 'walletconnect') => {
    setLocalError(null);
    try {
      if (type === 'metamask') await connectMetaMask();
      else await connectWC();
      setShowWalletModal(false);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Connection failed');
    }
  };

  if (connected && address) {
    return (
      <div className="relative">
        <button
          onClick={() => setShowDropdown(!showDropdown)}
          className="flex items-center gap-2 px-4 py-2 glass border border-white/10 hover:border-amber-500/30 rounded-xl transition-all"
        >
          <div className="text-right hidden sm:block">
            <p className="text-xs text-gray-500">{formatAddress(address, 6)}</p>
          </div>
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-orange-600" />
        </button>
        {showDropdown && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setShowDropdown(false)} />
            <div className="absolute right-0 mt-2 w-52 glass border border-white/10 rounded-xl shadow-xl z-50 p-2">
              <p className="px-3 py-1 text-xs text-gray-500">{formatAddress(address, 10)}</p>
              <p className="px-3 py-1 text-sm font-mono-numbers">
                {formatAmount(usdtBalance, TOKENS.usdt.decimals)} USDT
              </p>
              <p className="px-3 py-1 text-sm font-mono-numbers">
                {formatAmount(cl8yBalance, TOKENS.cl8y.decimals)} CL8Y
              </p>
              <button
                onClick={() => {
                  disconnect();
                  setShowDropdown(false);
                }}
                className="w-full mt-2 px-3 py-2 text-sm text-red-400 hover:bg-white/5 rounded-lg"
              >
                Disconnect
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <>
      <button
        onClick={() => setShowWalletModal(true)}
        disabled={connecting}
        className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-orange-600 text-white font-semibold rounded-xl shadow-lg shadow-amber-500/20 disabled:opacity-60"
      >
        {connecting ? 'Connecting...' : 'Connect Wallet'}
      </button>

      {showWalletModal &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={closeModal} />
            <div className="relative z-10 w-full max-w-sm glass border border-amber-500/20 rounded-2xl overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
                <h3 className="text-lg font-bold text-white">Connect Wallet</h3>
                <button
                  onClick={closeModal}
                  className="p-1 text-gray-400 hover:text-white transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>
              <div className="p-6 space-y-3">
                {(localError || error) && (
                  <div className="flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-400">
                    <span>{localError || error}</span>
                  </div>
                )}

                <p className="text-xs text-amber-500/70 uppercase tracking-wider font-medium">
                  Browser Extension
                </p>
                <WalletOption
                  name="MetaMask"
                  description={isMetaMaskAvailable ? 'Injected wallet' : 'Not installed'}
                  available={isMetaMaskAvailable}
                  loading={connecting}
                  onClick={() => handleConnect('metamask')}
                  disabled={connecting}
                />

                <p className="text-xs text-amber-500/70 uppercase tracking-wider mt-4 font-medium">
                  Mobile / WalletConnect
                </p>
                <WalletOption
                  name="WalletConnect"
                  description="Scan with mobile wallet"
                  available
                  loading={connecting}
                  onClick={() => handleConnect('walletconnect')}
                  disabled={connecting}
                />
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

interface WalletOptionProps {
  name: string;
  description: string;
  available: boolean;
  loading?: boolean;
  onClick: () => void;
  disabled?: boolean;
}

function WalletOption({ name, description, available, loading, onClick, disabled }: WalletOptionProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || !available}
      className={`
        w-full flex items-center gap-4 p-4 rounded-xl border transition-all duration-200
        ${
          available && !disabled
            ? 'border-white/5 hover:border-amber-500/40 hover:bg-amber-500/5 cursor-pointer group'
            : 'border-white/5 opacity-40 cursor-not-allowed'
        }
      `}
    >
      <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center">
        <svg className="w-6 h-6 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
          />
        </svg>
      </div>
      <div className="flex-1 text-left">
        <p className="font-medium text-white group-hover:text-amber-50 transition-colors">{name}</p>
        <p className="text-xs text-gray-500">{description}</p>
      </div>
      {loading ? (
        <svg className="w-5 h-5 text-amber-400 animate-spin" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      ) : null}
    </button>
  );
}
