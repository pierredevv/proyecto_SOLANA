import { Connection, PublicKey } from "@solana/web3.js";
import { env } from "../config/env.js";

export const connection = new Connection(env.RPC, "confirmed");

export function isBase58Pubkey(v: string): boolean {
  try {
    new PublicKey(v);
    return true;
  } catch {
    return false;
  }
}

export async function getSignaturesForAddress(address: string, limit = 50) {
  const pubkey = new PublicKey(address);
  return connection.getSignaturesForAddress(pubkey, { limit });
}

export async function getTransaction(signature: string) {
  return connection.getParsedTransaction(signature, {
    maxSupportedTransactionVersion: 0,
    commitment: "confirmed",
  });
}
