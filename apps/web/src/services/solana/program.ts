import { PASANAKU_IDL } from '@pasanaku/shared';
import {
  AnchorProvider,
  Program,
  type Idl,
} from '@coral-xyz/anchor';
import {
  Connection,
  Keypair,
  PublicKey,
  type Transaction,
  type TransactionInstruction,
  type VersionedTransaction,
} from '@solana/web3.js';

import { config, getProgramId } from '../../config';

/** Structural wallet shape accepted by Anchor 0.32 without importing its Node-only Wallet class. */
export type AnchorWalletLike = {
  publicKey: PublicKey;
  signTransaction: <T extends Transaction | VersionedTransaction>(transaction: T) => Promise<T>;
  signAllTransactions: <T extends Transaction | VersionedTransaction>(transactions: T[]) => Promise<T[]>;
};

export type TxContext = {
  program: Program<Idl>;
  connection: Connection;
  authority: PublicKey;
};

let connection: Connection | null = null;

export function getConnection(): Connection {
  if (!connection) connection = new Connection(config.rpcUrl, 'confirmed');
  return connection;
}

const readOnlyKeypair = Keypair.generate();
const readOnlyWallet: AnchorWalletLike = {
  publicKey: readOnlyKeypair.publicKey,
  signTransaction: async <T extends Transaction | VersionedTransaction>(transaction: T) =>
    transaction,
  signAllTransactions: async <T extends Transaction | VersionedTransaction>(transactions: T[]) =>
    transactions,
};

function providerFor(wallet: AnchorWalletLike): AnchorProvider {
  return new AnchorProvider(getConnection(), wallet, {
    commitment: 'confirmed',
    preflightCommitment: 'confirmed',
    skipPreflight: false,
  });
}

/** Anchor 0.32 derives the program id from the IDL address field. */
function currentIdl(): Idl {
  return {
    ...(PASANAKU_IDL as unknown as Idl),
    address: getProgramId().toBase58(),
  } as Idl;
}

/** Read-only program: fetching accounts never needs the connected wallet. */
export function getReadOnlyProgram(): Program<Idl> {
  return new Program<Idl>(currentIdl(), providerFor(readOnlyWallet));
}

/** Writable program bound to the connected wallet (authority for all instructions). */
export function getProgram(wallet: AnchorWalletLike): Program<Idl> {
  return new Program<Idl>(currentIdl(), providerFor(wallet));
}

/**
 * Wallet adapters expose optional signing methods. Anchor requires them to be present,
 * so we validate and adapt the state explicitly instead of assuming success.
 */
export function toAnchorWallet(wallet: {
  publicKey: PublicKey | null;
  signTransaction: AnchorWalletLike['signTransaction'] | undefined;
  signAllTransactions: AnchorWalletLike['signAllTransactions'] | undefined;
}): AnchorWalletLike {
  if (!wallet.publicKey || !wallet.signTransaction || !wallet.signAllTransactions) {
    throw new Error('wallet-not-ready');
  }
  return {
    publicKey: wallet.publicKey,
    signTransaction: wallet.signTransaction,
    signAllTransactions: wallet.signAllTransactions,
  };
}

/** Narrow, implementation-agnostic view of Anchor's method builder. */
export type AccountMetaInput = {
  pubkey: PublicKey;
  isSigner: boolean;
  isWritable: boolean;
};

export type InstructionBuilder = {
  accounts: (accounts: Record<string, unknown>) => InstructionBuilder;
  remainingAccounts: (accounts: AccountMetaInput[]) => InstructionBuilder;
  /** Anchor 0.32 MethodsBuilder exposes `instruction()` (singular); there is no `instructions()`. */
  instruction: () => Promise<TransactionInstruction>;
};

export type InstructionFactory = (
  ...args: unknown[]
) => InstructionBuilder;

/**
 * The generated IDL is synced after `anchor build`. We access methods through this
 * stable adapter so the app compiles even while the generated IDL is a stub.
 */
export function methodsOf(program: Program<Idl>): Record<string, InstructionFactory> {
  return program.methods as unknown as Record<string, InstructionFactory>;
}

export function getProgramIdUnsafe(): PublicKey | null {
  try {
    return getProgramId();
  } catch {
    return null;
  }
}
