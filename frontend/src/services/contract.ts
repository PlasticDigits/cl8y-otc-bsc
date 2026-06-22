import { ethers, Contract } from 'ethers';
import {
  CL8Y_TOKEN,
  DEFAULT_RATE,
  OTC_CONTRACT,
  USDT_TOKEN,
} from '../utils/constants';
import { getProvider } from './bsc/provider';
import { computeCl8yOut } from '../utils/swap';
import type { OtcConfig } from '../types/contracts';

const DEV_MODE = import.meta.env.VITE_DEV_MODE === 'true';

const MOCK_CONFIG: OtcConfig = {
  owner: import.meta.env.VITE_MOCK_OWNER || '0x0000000000000000000000000000000000000001',
  cl8y_token: CL8Y_TOKEN,
  usdt_token: USDT_TOKEN,
  destination: '0x00000000000000000000000000000000000000d3',
  rate: DEFAULT_RATE,
};

export const OTC_ABI = [
  'function swap(uint256 usdtAmount)',
  'function updateRate(uint256 newRate)',
  'function updateDestination(address newDestination)',
  'function simulateSwap(uint256 usdtIn) view returns (uint256)',
  'function rate() view returns (uint256)',
  'function totalUsdtSpent() view returns (uint256)',
  'function destination() view returns (address)',
  'function owner() view returns (address)',
  'function cl8y() view returns (address)',
  'function usdt() view returns (address)',
  'event Swapped(address indexed user, uint256 usdtIn, uint256 cl8yOut)',
] as const;

export const ERC20_ABI = [
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address,address) view returns (uint256)',
  'function approve(address,uint256) returns (bool)',
] as const;

export function getOtcContract(signerOrProvider?: ethers.Signer | ethers.Provider): Contract {
  const provider = signerOrProvider ?? getProvider();
  if (!OTC_CONTRACT && !DEV_MODE) {
    throw new Error('OTC contract address not configured');
  }
  const address = OTC_CONTRACT || ethers.ZeroAddress;
  return new Contract(address, OTC_ABI, provider);
}

export function getErc20Contract(
  tokenAddress: string,
  signerOrProvider?: ethers.Signer | ethers.Provider
): Contract {
  const provider = signerOrProvider ?? getProvider();
  return new Contract(tokenAddress, ERC20_ABI, provider);
}

class ContractService {
  getOtcAddress(): string {
    return OTC_CONTRACT;
  }

  async getConfig(): Promise<OtcConfig> {
    if (DEV_MODE && !OTC_CONTRACT) return MOCK_CONFIG;
    const contract = getOtcContract();
    const [owner, cl8y, usdt, destination, rate] = await Promise.all([
      contract.owner(),
      contract.cl8y(),
      contract.usdt(),
      contract.destination(),
      contract.rate(),
    ]);
    return {
      owner,
      cl8y_token: cl8y,
      usdt_token: usdt,
      destination,
      rate: rate.toString(),
    };
  }

  async getTotalUsdtSpent(): Promise<string> {
    if (DEV_MODE && !OTC_CONTRACT) return '0';
    const contract = getOtcContract();
    const total = await contract.totalUsdtSpent();
    return total.toString();
  }

  async simulateSwap(usdtIn: string): Promise<string> {
    if (DEV_MODE && !OTC_CONTRACT) {
      const config = await this.getConfig();
      return computeCl8yOut(usdtIn, config.rate).toString();
    }
    const contract = getOtcContract();
    const out = await contract.simulateSwap(usdtIn);
    return out.toString();
  }

  async getErc20Balance(tokenAddress: string, walletAddress: string): Promise<string> {
    if (DEV_MODE) {
      if (tokenAddress.toLowerCase() === USDT_TOKEN.toLowerCase()) return '5000000000000000000';
      if (tokenAddress.toLowerCase() === CL8Y_TOKEN.toLowerCase()) return '10000000000000000000';
      return '0';
    }
    const contract = getErc20Contract(tokenAddress);
    const balance = await contract.balanceOf(walletAddress);
    return balance.toString();
  }

  async getOtcCl8yBalance(): Promise<string> {
    const otcAddress = this.getOtcAddress();
    if (!otcAddress && DEV_MODE) return '50000000000000000000';
    if (!otcAddress) return '0';
    return this.getErc20Balance(CL8Y_TOKEN, otcAddress);
  }

  async getUsdtAllowance(owner: string, spender: string): Promise<string> {
    if (DEV_MODE && !OTC_CONTRACT) return ethers.MaxUint256.toString();
    const contract = getErc20Contract(USDT_TOKEN);
    const allowance = await contract.allowance(owner, spender);
    return allowance.toString();
  }

  async executeSwap(
    signer: ethers.Signer,
    usdtAmountBase: string
  ): Promise<{ txHash: string }> {
    if (DEV_MODE && !OTC_CONTRACT) {
      return { txHash: 'MOCK_TX_HASH' };
    }
    const userAddress = await signer.getAddress();
    const otcAddress = this.getOtcAddress();
    if (!otcAddress) throw new Error('OTC contract address not configured');

    const usdt = getErc20Contract(USDT_TOKEN, signer);
    const allowance = await usdt.allowance(userAddress, otcAddress);
    if (BigInt(allowance) < BigInt(usdtAmountBase)) {
      const approveTx = await usdt.approve(otcAddress, ethers.MaxUint256);
      await approveTx.wait();
    }

    const otc = getOtcContract(signer);
    const tx = await otc.swap(usdtAmountBase);
    const receipt = await tx.wait();
    return { txHash: receipt?.hash ?? tx.hash };
  }

  async updateRate(signer: ethers.Signer, rateBase: string): Promise<{ txHash: string }> {
    const otc = getOtcContract(signer);
    const tx = await otc.updateRate(rateBase);
    const receipt = await tx.wait();
    return { txHash: receipt?.hash ?? tx.hash };
  }

  async updateDestination(
    signer: ethers.Signer,
    destination: string
  ): Promise<{ txHash: string }> {
    const otc = getOtcContract(signer);
    const tx = await otc.updateDestination(destination);
    const receipt = await tx.wait();
    return { txHash: receipt?.hash ?? tx.hash };
  }
}

export const contractService = new ContractService();
