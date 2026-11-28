import type { Request, Response, NextFunction } from "express";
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
  const status = isHttp ? err.status : 500;
  const code = isHttp ? err.code : "INTERNAL_ERROR";
  const message = isHttp ? err.message : "Internal server error";

  const payload: Record<string, unknown> = {
    error: {
      code,
      message,
      ...(isHttp && err.details !== undefined ? { details: err.details } : {}),
    },
  };

  if (!isHttp && env.NODE_ENV !== "production") {
    payload.error = {
      ...(payload.error as Record<string, unknown>),
      stack: err instanceof Error ? err.stack : undefined,
    };
  }

  if (env.NODE_ENV !== "production") {
    console.error("[error]", err);
  }

  res.status(status).json(payload);
}
