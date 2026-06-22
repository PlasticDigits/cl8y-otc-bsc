import { BSC_EXPLORER_URL } from './constants';

export function formatAmount(
  baseAmount: string | number | bigint,
  decimals: number = 18,
  displayDecimals?: number
): string {
  let amount: number;

  if (typeof baseAmount === 'bigint') {
    const divisor = BigInt(10 ** decimals);
    const wholePart = baseAmount / divisor;
    const fractionalPart = baseAmount % divisor;
    const fractionalStr = fractionalPart.toString().padStart(decimals, '0');
    amount = parseFloat(`${wholePart}.${fractionalStr}`);
  } else if (typeof baseAmount === 'string') {
    amount = parseFloat(baseAmount) / Math.pow(10, decimals);
  } else {
    amount = baseAmount / Math.pow(10, decimals);
  }

  const maxDecimals = displayDecimals ?? Math.min(decimals, 6);
  const minDecimals = Math.min(2, maxDecimals);

  return amount.toLocaleString('en-US', {
    minimumFractionDigits: minDecimals,
    maximumFractionDigits: maxDecimals,
  });
}

export function parseAmount(humanAmount: string | number, decimals: number = 18): string {
  const amount = typeof humanAmount === 'string' ? parseFloat(humanAmount) : humanAmount;
  if (Number.isNaN(amount) || amount <= 0) return '0';
  return Math.floor(amount * Math.pow(10, decimals)).toString();
}

export function formatAddress(address: string, chars: number = 8): string {
  if (address.length <= chars * 2 + 3) return address;
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

export function getScannerUrl(): string {
  return BSC_EXPLORER_URL;
}

export function getAddressScannerUrl(address: string): string {
  return `${getScannerUrl()}/address/${address}`;
}

export function getTxScannerUrl(txHash: string): string {
  return `${getScannerUrl()}/tx/${txHash}`;
}
