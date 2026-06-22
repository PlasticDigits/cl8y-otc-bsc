export function validateAddress(address: string): { valid: boolean; error?: string } {
  if (!address || address.trim() === '') {
    return { valid: false, error: 'Address is required' };
  }
  if (!address.startsWith('0x') || address.length !== 42) {
    return { valid: false, error: 'Invalid Ethereum address format' };
  }
  return { valid: true };
}

export function isZeroAddress(address: string): boolean {
  if (!address) return true;
  return address === '0x0000000000000000000000000000000000000000';
}
