import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AdminPage } from '../pages/AdminPage';
import { useWalletStore } from '../stores/wallet';

vi.mock('../services/contract', () => ({
  contractService: {
    getConfig: vi.fn(() =>
      Promise.resolve({
        owner: '0x0000000000000000000000000000000000000001',
        cl8y_token: '0x8F452a1fdd388A45e1080992eFF051b4dd9048d2',
        usdt_token: '0x55d398326f99059fF775485246999027B3197955',
        destination: '0x00000000000000000000000000000000000000d3',
        rate: '700000000000000000',
      })
    ),
    getErc20Balance: vi.fn(() => Promise.resolve('0')),
    getOtcAddress: () => '',
    getOtcCl8yBalance: vi.fn(() => Promise.resolve('0')),
    updateRate: vi.fn(),
    updateDestination: vi.fn(),
  },
}));

const MOCK_OTC = '0x0000000000000000000000000000000000000abc';

vi.mock('../utils/constants', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../utils/constants')>();
  return {
    ...actual,
    OTC_CONTRACT: '0x0000000000000000000000000000000000000abc',
  };
});

function renderAdmin() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <AdminPage />
    </QueryClientProvider>
  );
}

describe('AdminPage', () => {
  beforeEach(() => {
    useWalletStore.setState({
      connected: false,
      address: null,
      usdtBalance: '0',
      cl8yBalance: '0',
      signer: null,
      provider: null,
      connectionType: null,
    });
  });

  it('shows locked state when not connected', () => {
    renderAdmin();
    expect(screen.getByText(/Connect owner wallet/i)).toBeInTheDocument();
  });

  it('shows locked state for non-owner wallet', async () => {
    useWalletStore.setState({
      connected: true,
      address: '0x0000000000000000000000000000000000000002',
    });
    renderAdmin();
    await waitFor(() => {
      expect(screen.getByText(/Admin Locked/i)).toBeInTheDocument();
    });
  });

  it('unlocks for owner wallet', async () => {
    useWalletStore.setState({
      connected: true,
      address: '0x0000000000000000000000000000000000000001',
    });
    renderAdmin();
    await waitFor(() => {
      expect(screen.getByText(/Owner Admin/i)).toBeInTheDocument();
    });
  });

  it('shows CL8Y deposit address with copy', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    useWalletStore.setState({
      connected: true,
      address: '0x0000000000000000000000000000000000000001',
    });
    renderAdmin();
    await waitFor(() => {
      expect(screen.getByText(/Send CL8Y to this address/i)).toBeInTheDocument();
    });
    const addressButton = screen.getByRole('button', { name: MOCK_OTC });
    fireEvent.click(addressButton);
    expect(writeText).toHaveBeenCalledWith(MOCK_OTC);
    await waitFor(() => {
      expect(screen.getByText(/Copied!/i)).toBeInTheDocument();
    });
  });
});
