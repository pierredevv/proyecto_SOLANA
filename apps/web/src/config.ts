import { DEFAULT_DECIMALS, DEFAULT_TOKEN_LABEL } from '@pasanaku/shared';
import { PublicKey } from '@solana/web3.js';

export type SolanaNetwork = 'devnet' | 'testnet' | 'mainnet-beta';

function normalizeNetwork(value: string | undefined): SolanaNetwork {
  if (value === 'testnet' || value === 'mainnet-beta') return value;
  return 'devnet';
}

// `import.meta.env` only exists under Vite; fall back to an empty env so node:test can import this module.
const env = import.meta.env ?? ({} as ImportMetaEnv);

export const config = {
  network: normalizeNetwork(env.VITE_SOLANA_NETWORK),
  rpcUrl: env.VITE_SOLANA_RPC_URL || 'https://api.devnet.solana.com',
  programId: env.VITE_SOLANA_PROGRAM_ID ?? '',
  mint: env.VITE_PASANAKU_TEST_MINT ?? '',
  tokenLabel: env.VITE_PASANAKU_TOKEN_LABEL || DEFAULT_TOKEN_LABEL,
  decimals: Number.isFinite(Number(env.VITE_PASANAKU_TOKEN_DECIMALS))
    ? Number(env.VITE_PASANAKU_TOKEN_DECIMALS ?? DEFAULT_DECIMALS)
    : DEFAULT_DECIMALS,
  apiUrl: (env.VITE_API_URL || 'http://localhost:4000/api').replace(/\/$/, ''),
  explorerCluster: (() => {
    const network = normalizeNetwork(env.VITE_SOLANA_NETWORK);
    return network === 'devnet' ? '?cluster=devnet' : network === 'testnet' ? '?cluster=testnet' : '';
  })(),
  demoGroupId: env.VITE_DEMO_GROUP_ID ? Number(env.VITE_DEMO_GROUP_ID) : undefined,
  demoMemberWallets: (env.VITE_DEMO_MEMBER_WALLETS ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean),
} as const;

export function isValidPublicKey(value: string | undefined): value is string {
  if (!value) return false;
  try {
    new PublicKey(value);
    return true;
  } catch {
    return false;
  }
}

export function isOnChainConfigured(): boolean {
  return isValidPublicKey(config.programId);
}

export function getProgramId(): PublicKey {
  if (!isValidPublicKey(config.programId)) {
    throw new Error('VITE_SOLANA_PROGRAM_ID is not configured');
  }
  return new PublicKey(config.programId);
}

export function getMint(): PublicKey {
  if (!isValidPublicKey(config.mint)) {
    throw new Error('VITE_PASANAKU_TEST_MINT is not configured');
  }
  return new PublicKey(config.mint);
}
