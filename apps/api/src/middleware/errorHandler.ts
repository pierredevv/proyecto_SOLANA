import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { env } from "../config/env.js";

export class HttpError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  const isHttp = err instanceof HttpError;
  const isZod = err instanceof ZodError;
  const status = isHttp ? err.status : isZod ? 400 : 500;
  const code = isHttp ? err.code : isZod ? "VALIDATION_ERROR" : "INTERNAL_ERROR";
  const message = isHttp ? err.message : isZod ? "Invalid request data" : "Internal server error";

  const payload: Record<string, unknown> = {
    error: {
      code,
      message,
      ...(isHttp && err.details !== undefined ? { details: err.details } : {}),
      ...(isZod ? { details: err.flatten() } : {}),
    },
  };

  if (!isHttp && !isZod && env.NODE_ENV !== "production") {
    payload.error = {
      ...(payload.error as Record<string, unknown>),
      stack: err instanceof Error ? err.stack : undefined,
    };
  }

  if (env.NODE_ENV !== "production") {
    // Log the classification only. Never dump raw errors: they may contain
    // upstream URLs, headers or credentials from optional integrations.
    console.error(`[error] ${code} ${message}`);
  }

  res.status(status).json(payload);
}
