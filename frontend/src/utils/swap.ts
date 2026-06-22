import { CL8Y_UNIT } from './constants';

/**
 * Compute CL8Y output from USDT input (base units, 18 decimals).
 * cl8yOut = usdtIn * 10^18 / rate (floored)
 */
export function computeCl8yOut(usdtInBase: string, rateBase: string): bigint {
  const usdt = BigInt(usdtInBase || '0');
  const rate = BigInt(rateBase || '0');
  if (usdt <= 0n || rate <= 0n) return 0n;
  return (usdt * CL8Y_UNIT) / rate;
}

/** Human-readable CL8Y price in USDT (e.g. 0.70) */
export function priceToUsdtDisplay(rateBase: string): string {
  const p = BigInt(rateBase || '0');
  if (p <= 0n) return '0';
  const whole = p / CL8Y_UNIT;
  const frac = (p % CL8Y_UNIT).toString().padStart(18, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : whole.toString();
}

/** CL8Y received per 1 USDT at given rate */
export function cl8yPerUsdt(rateBase: string): string {
  const oneUsdt = CL8Y_UNIT.toString();
  const out = computeCl8yOut(oneUsdt, rateBase);
  const whole = out / CL8Y_UNIT;
  const frac = (out % CL8Y_UNIT).toString().padStart(18, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : whole.toString();
}

/** Check if connected wallet is contract owner */
export function isOwnerWallet(walletAddress: string | null, ownerAddress: string | null): boolean {
  if (!walletAddress || !ownerAddress) return false;
  return walletAddress.toLowerCase() === ownerAddress.toLowerCase();
}
