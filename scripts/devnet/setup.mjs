/**
 * Creates the PASANAKU Devnet test environment:
 * - three demo wallets (Ana, Carlos, María), funded from the deployer keypair
 * - one SPL mint with 6 decimals, explicitly a TEST asset
 * - token accounts and a test balance for each wallet
 *
 * Keypairs are written OUTSIDE the repository (default ~/.config/solana/pasanaku) with 0600.
 * The deployer keypair is never printed or copied into the repo.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  SystemProgram,
  sendAndConfirmTransaction,
  Transaction,
} from '@solana/web3.js';
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccount,
  createMint,
  getAssociatedTokenAddressSync,
  mintTo,
} from '@solana/spl-token';

const rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
const keyDir = resolve(process.env.PASANAKU_KEYPAIR_DIR || join(homedir(), '.config/solana/pasanaku'));
const deployerPath = resolve(
  process.env.DEPLOYER_KEYPAIR_PATH || join(homedir(), '.config/solana/id.json'),
);
const connection = new Connection(rpcUrl, 'confirmed');
const WALLET_FUNDING_SOL = Number(process.env.PASANAKU_WALLET_FUNDING_SOL || 1);

function loadKeypair(path) {
  if (!existsSync(path)) {
    throw new Error(`Keypair not found: ${path}`);
  }
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(path, 'utf8'))));
}

function loadOrCreate(name) {
  mkdirSync(keyDir, { recursive: true, mode: 0o700 });
  const path = join(keyDir, `${name}.json`);
  if (existsSync(path)) {
    return loadKeypair(path);
  }
  const keypair = Keypair.generate();
  writeFileSync(path, JSON.stringify(Array.from(keypair.secretKey)), { mode: 0o600 });
  return keypair;
}

async function fundFromDeployer(deployer, destination, sol) {
  const balance = await connection.getBalance(destination);
  if (balance >= sol * LAMPORTS_PER_SOL) return;

  const transaction = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: deployer.publicKey,
      toPubkey: destination,
      lamports: Math.floor(sol * LAMPORTS_PER_SOL),
    }),
  );
  await sendAndConfirmTransaction(connection, transaction, [deployer], { commitment: 'confirmed' });
}

async function main() {
  const deployer = loadKeypair(deployerPath);
  const deployerBalance = await connection.getBalance(deployer.publicKey);
  console.log(`Deployer: ${deployer.publicKey.toBase58()} (${(deployerBalance / LAMPORTS_PER_SOL).toFixed(2)} SOL)`);
  if (deployerBalance < WALLET_FUNDING_SOL * 3 * LAMPORTS_PER_SOL) {
    throw new Error(
      'Deployer needs at least 3× PASANAKU_WALLET_FUNDING_SOL to fund the demo wallets.',
    );
  }

  const wallets = {
    ana: loadOrCreate('ana'),
    carlos: loadOrCreate('carlos'),
    maria: loadOrCreate('maria'),
  };

  for (const [name, wallet] of Object.entries(wallets)) {
    await fundFromDeployer(deployer, wallet.publicKey, WALLET_FUNDING_SOL);
    const balance = await connection.getBalance(wallet.publicKey);
    console.log(`${name}: ${wallet.publicKey.toBase58()} (${(balance / LAMPORTS_PER_SOL).toFixed(2)} SOL)`);
  }

  // Authority belongs to the deployer; the demo only needs token transfers, never new minting.
  const mint = await createMint(connection, deployer, deployer.publicKey, null, 6);

  for (const wallet of Object.values(wallets)) {
    const ata = getAssociatedTokenAddressSync(
      mint,
      wallet.publicKey,
      true,
      TOKEN_PROGRAM_ID,
      ASSOCIATED_TOKEN_PROGRAM_ID,
    );
    await createAssociatedTokenAccount(connection, deployer, mint, wallet.publicKey);
    await mintTo(connection, deployer, mint, ata, deployer.publicKey, 100_000_000);
  }

  console.log(`\nPASANAKU_TEST_MINT=${mint.toBase58()}`);
  console.log('Keypairs stored outside the repo at:', keyDir);
  console.log('Set PASANAKU_TEST_MINT and VITE_PASANAKU_TEST_MINT in your .env files.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
