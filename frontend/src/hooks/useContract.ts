import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { contractService } from '../services/contract';
import { OTC_CONTRACT, POLLING_INTERVAL } from '../utils/constants';
import { useWalletStore } from '../stores/wallet';

const DEV_MODE = import.meta.env.VITE_DEV_MODE === 'true';

export function useOtcConfig() {
  return useQuery({
    queryKey: ['otc', 'config'],
    queryFn: () => contractService.getConfig(),
    refetchInterval: POLLING_INTERVAL,
  });
}

export function useOtcCl8yBalance() {
  return useQuery({
    queryKey: ['otc', 'cl8yBalance'],
    queryFn: () => contractService.getOtcCl8yBalance(),
    refetchInterval: POLLING_INTERVAL,
  });
}

export function useSwap() {
  const queryClient = useQueryClient();
  const signer = useWalletStore((s) => s.signer);

  return useMutation({
    mutationFn: async (usdtAmountBase: string) => {
      if (DEV_MODE && !OTC_CONTRACT) {
        return contractService.executeSwap(null as never, usdtAmountBase);
      }
      if (!signer) throw new Error('Wallet not connected');
      return contractService.executeSwap(signer, usdtAmountBase);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['otc'] });
    },
  });
}

export function useUpdateRate() {
  const queryClient = useQueryClient();
  const signer = useWalletStore((s) => s.signer);

  return useMutation({
    mutationFn: async (rateBase: string) => {
      if (!signer) throw new Error('Wallet not connected');
      return contractService.updateRate(signer, rateBase);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['otc'] }),
  });
}

export function useUpdateDestination() {
  const queryClient = useQueryClient();
  const signer = useWalletStore((s) => s.signer);

  return useMutation({
    mutationFn: async (destination: string) => {
      if (!signer) throw new Error('Wallet not connected');
      return contractService.updateDestination(signer, destination);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['otc'] }),
  });
}
