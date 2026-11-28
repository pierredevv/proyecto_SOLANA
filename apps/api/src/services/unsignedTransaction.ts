import { PASANAKU_IDL, SEEDS } from "@pasanaku/shared";
import { ASSOCIATED_TOKEN_PROGRAM_ID, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { PublicKey, SystemProgram, Transaction, TransactionInstruction } from "@solana/web3.js";

import { env } from "../config/env.js";
import { HttpError } from "../middleware/errorHandler.js";
import type { ValidatedProposal } from "../agent/types.js";
import { frequencyToCode } from "../agent/format.js";
import { connection } from "./solanaReader.js";

// Canonical program IDs come from @solana/spl-token instead of hardcoded literals.
const FALLBACK_PROGRAM_ID = "6QyEiW1DNJTdySV1XKoJPcc4QAYb1UkktCH9coPR6Qi5";

type IdlLike = {
  address?: string;
  instructions: Array<{ name: string; discriminator: number[] }>;
};

const idl = PASANAKU_IDL as unknown as IdlLike;

function u64(value: bigint): Buffer {
  const buffer = Buffer.alloc(8);
  buffer.writeBigUInt64LE(value);
  return buffer;
}

function stringField(value: string): Buffer {
  const bytes = Buffer.from(value, "utf8");
  const length = Buffer.alloc(4);
  length.writeUInt32LE(bytes.length);
  return Buffer.concat([length, bytes]);
}

export interface UnsignedPlanOptions {
  /** Test-only override: avoids an RPC call while building the transaction. */
  blockhash?: string;
  tokenProgram?: string;
}

export interface UnsignedPlan {
  programId: string;
  blockhash: string;
  transactionBase64: string;
  instructionDataHex: string;
  accounts: Array<{ name: string; pubkey: string; writable: boolean; signer: boolean }>;
  requiresExplicitConfirmation: true;
}

/**
 * Builds a real unsigned transaction from an already validated proposal.
 * The backend never signs: the fee payer is the user's wallet and the
 * frontend must still ask for explicit wallet confirmation.
 */
export async function buildUnsignedInitializeGroup(
  proposal: ValidatedProposal,
  creatorWallet: string,
  options: UnsignedPlanOptions = {},
): Promise<UnsignedPlan> {
  const instruction = idl.instructions.find((item) => item.name === "initialize_group");
  if (!instruction) throw new HttpError(500, "IDL_MISSING_INSTRUCTION", "IDL sin initialize_group");

  let creator: PublicKey;
  try {
    creator = new PublicKey(creatorWallet);
  } catch {
    throw new HttpError(400, "INVALID_WALLET", "La wallet no es una PublicKey válida");
  }

  const programId = new PublicKey(env.PROGRAM_ID ?? idl.address ?? FALLBACK_PROGRAM_ID);
  const groupIdBytes = u64(BigInt(proposal.groupId));
  const [group] = PublicKey.findProgramAddressSync([Buffer.from(SEEDS.group), groupIdBytes], programId);
  const [vaultAuthority] = PublicKey.findProgramAddressSync(
    [Buffer.from(SEEDS.vaultAuthority), group.toBuffer()],
    programId,
  );
  const mint = new PublicKey(proposal.mint);

  let tokenProgram: PublicKey;
  if (options.tokenProgram) {
    tokenProgram = new PublicKey(options.tokenProgram);
  } else {
    try {
      const info = await connection.getAccountInfo(mint, "confirmed");
      tokenProgram = info?.owner ?? TOKEN_PROGRAM_ID;
    } catch {
      throw new HttpError(502, "RPC_UNAVAILABLE", "No se pudo verificar el mint en RPC");
    }
  }

  const associatedTokenProgram = ASSOCIATED_TOKEN_PROGRAM_ID;
  const [vault] = PublicKey.findProgramAddressSync(
    [vaultAuthority.toBuffer(), tokenProgram.toBuffer(), mint.toBuffer()],
    associatedTokenProgram,
  );

  const data = Buffer.concat([
    Buffer.from(instruction.discriminator),
    groupIdBytes,
    stringField(proposal.name),
    stringField(proposal.description),
    Buffer.from([proposal.memberCount]),
    u64(proposal.contributionBaseUnits),
    Buffer.from([frequencyToCode(proposal.frequency)]),
  ]);

  const keys = [
    { pubkey: creator, isSigner: true, isWritable: true },
    { pubkey: mint, isSigner: false, isWritable: false },
    { pubkey: group, isSigner: false, isWritable: true },
    { pubkey: vaultAuthority, isSigner: false, isWritable: false },
    { pubkey: vault, isSigner: false, isWritable: true },
    { pubkey: associatedTokenProgram, isSigner: false, isWritable: false },
    { pubkey: tokenProgram, isSigner: false, isWritable: false },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
  ];

  const blockhash =
    options.blockhash ??
    (await connection.getLatestBlockhash("confirmed").catch(() => {
      throw new HttpError(502, "RPC_UNAVAILABLE", "No se pudo obtener un blockhash");
    })).blockhash;

  const transaction = new Transaction({ feePayer: creator, recentBlockhash: blockhash });
  transaction.add(new TransactionInstruction({ programId, keys, data }));

  return {
    programId: programId.toBase58(),
    blockhash,
    transactionBase64: transaction
      .serialize({ requireAllSignatures: false, verifySignatures: false })
      .toString("base64"),
    instructionDataHex: data.toString("hex"),
    accounts: keys.map((key, index) => ({
      name: ["creator", "mint", "group", "vaultAuthority", "vault", "associatedTokenProgram", "tokenProgram", "systemProgram"][index] ?? "unknown",
      pubkey: key.pubkey.toBase58(),
      writable: key.isWritable,
      signer: key.isSigner,
    })),
    requiresExplicitConfirmation: true,
  };
}
