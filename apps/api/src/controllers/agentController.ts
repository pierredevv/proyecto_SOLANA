import type { Request, Response, NextFunction } from "express";
import { z } from "zod";

import { parseMessage, parseSource, planFromProposal } from "../services/agentService.js";
import { readGroupState } from "../services/groupStateService.js";

export const parseRequestSchema = z.object({
  message: z.string().min(3).max(2000),
  locale: z.enum(["es", "en"]).default("es"),
});

export const sourceRequestSchema = z.object({
  url: z.string().url().max(2048),
  locale: z.enum(["es", "en"]).default("es"),
});

export const planRequestSchema = z.object({
  proposal: z.unknown(),
  wallet: z.string().min(32).max(64),
  locale: z.enum(["es", "en"]).default("es"),
});

export const groupStatusParamsSchema = z.object({
  groupId: z
    .string()
    .regex(/^\d+$/, "groupId must be a positive integer")
    .refine((value) => {
      try {
        return BigInt(value) > 0n && BigInt(value) <= BigInt(Number.MAX_SAFE_INTEGER);
      } catch {
        return false;
      }
    }, "groupId is out of range"),
});

function localeOf(req: Request): "es" | "en" {
  return req.body?.locale === "en" ? "en" : "es";
}

export async function parseGroupRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await parseMessage(req.body.message as string, localeOf(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function parseSourceRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await parseSource(req.body.url as string, localeOf(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function planGroupRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await planFromProposal(req.body.proposal, req.body.wallet as string, localeOf(req));
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function groupStatusRequest(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await readGroupState(Number(req.params.groupId));
    res.json(result);
  } catch (error) {
    next(error);
  }
}
