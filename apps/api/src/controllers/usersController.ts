import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { fetchProfile, saveProfile } from "../services/profileService.js";

const walletParamsSchema = z.object({
  wallet: z.string().min(32).max(64), // base58 rough bounds
});

export async function getUserByWallet(req: Request, res: Response, next: NextFunction) {
  try {
    const { wallet } = walletParamsSchema.parse(req.params);
    const profile = await fetchProfile(wallet);
    res.json({ data: profile });
  } catch (e) {
    next(e);
  }
}

const profileBodySchema = z.object({
  display_name: z.string().max(80).nullable().optional(),
  bio: z.string().max(280).nullable().optional(),
  locale: z.enum(["es", "en"]).optional(),
});

export async function putUserByWallet(req: Request, res: Response, next: NextFunction) {
  try {
    const { wallet } = walletParamsSchema.parse(req.params);
    const body = profileBodySchema.parse(req.body ?? {});
    const saved = await saveProfile(wallet, {
      display_name: body.display_name ?? null,
      bio: body.bio ?? null,
      locale: body.locale ?? "es",
    });
    res.json({ data: saved });
  } catch (e) {
    next(e);
  }
}
