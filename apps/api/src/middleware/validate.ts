import type { Request, Response, NextFunction } from "express";
import type { ZodSchema } from "zod";
import { HttpError } from "./errorHandler.js";

type Source = "body" | "query" | "params";

export function validate(schema: ZodSchema, source: Source = "body") {
  return (req: Request, _res: Response, next: NextFunction) => {
    const data = req[source];
    const result = schema.safeParse(data);
    if (!result.success) {
      return next(
        new HttpError(400, "VALIDATION_ERROR", "Invalid request data", result.error.flatten())
      );
    }
    // overwrite with parsed (coerced/defaulted)
    (req as unknown as Record<string, unknown>)[source] = result.data;
    next();
  };
}
