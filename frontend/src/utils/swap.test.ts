import { describe, it, expect } from 'vitest';
import {
  computeCl8yOut,
  priceToUsdtDisplay,
  cl8yPerUsdt,
  isOwnerWallet,
} from './swap';
import { CL8Y_UNIT, DEFAULT_RATE } from './constants';

describe('computeCl8yOut', () => {
  it('returns 1 CL8Y for 0.70 USDT at default rate', () => {
    expect(computeCl8yOut(DEFAULT_RATE, DEFAULT_RATE)).toBe(CL8Y_UNIT);
  });

  it('returns 0 for zero USDT input', () => {
    expect(computeCl8yOut('0', DEFAULT_RATE)).toBe(0n);
  });

  it('returns 0 for zero or invalid rate', () => {
    expect(computeCl8yOut(DEFAULT_RATE, '0')).toBe(0n);
    expect(computeCl8yOut(DEFAULT_RATE, '')).toBe(0n);
  });

  it('returns ~1.428571 CL8Y for 1 USDT at default price', () => {
    expect(computeCl8yOut(CL8Y_UNIT.toString(), DEFAULT_RATE)).toBe(1428571428571428571n);
  });

  it('returns 10 CL8Y for 7 USDT at default price', () => {
    expect(computeCl8yOut((7n * CL8Y_UNIT).toString(), DEFAULT_RATE)).toBe(CL8Y_UNIT * 10n);
  });

  it('returns 1 CL8Y for 1 USDT when rate is 1 USDT per CL8Y', () => {
    expect(computeCl8yOut(CL8Y_UNIT.toString(), CL8Y_UNIT.toString())).toBe(CL8Y_UNIT);
  });

  it('scales linearly with USDT input', () => {
    const one = computeCl8yOut(DEFAULT_RATE, DEFAULT_RATE);
    const two = computeCl8yOut((2n * BigInt(DEFAULT_RATE)).toString(), DEFAULT_RATE);
    expect(two).toBe(one * 2n);
  });
});

describe('priceToUsdtDisplay', () => {
  it('formats default rate as 0.7', () => {
    expect(priceToUsdtDisplay(DEFAULT_RATE)).toBe('0.7');
  });

  it('formats 1 USDT rate as 1', () => {
    expect(priceToUsdtDisplay(CL8Y_UNIT.toString())).toBe('1');
  });
});

describe('cl8yPerUsdt', () => {
  it('returns ~1.428 CL8Y per USDT at 0.70 price', () => {
    const per = cl8yPerUsdt(DEFAULT_RATE);
    expect(parseFloat(per)).toBeCloseTo(1.428571, 4);
  });
});

describe('isOwnerWallet', () => {
  it('matches case-insensitively', () => {
    expect(isOwnerWallet('0xABC', '0xabc')).toBe(true);
  });

  it('returns false when addresses differ', () => {
    expect(isOwnerWallet('0x0001', '0x0002')).toBe(false);
  });

  it('returns false for null', () => {
    expect(isOwnerWallet(null, '0xabc')).toBe(false);
  });
});
