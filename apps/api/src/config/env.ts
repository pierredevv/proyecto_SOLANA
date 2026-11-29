import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";

// The monorepo keeps a single .env at the root. Using an absolute path makes
// `pnpm --filter` and direct `node dist/index.js` behave the same way.
dotenv.config({ path: fileURLToPath(new URL("../../../../.env", import.meta.url)) });

/** Empty placeholders in .env.example must behave like "not configured". */
const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalText = z.preprocess(emptyToUndefined, z.string().min(1).optional());
const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  CORS_ORIGIN: z.string().min(1).default("http://localhost:5173"),
  // Optional while Supabase is deliberately omitted from the demo.
  SUPABASE_URL: optionalUrl,
  SUPABASE_SERVICE_ROLE_KEY: optionalText,
  SUPABASE_ANON_KEY: optionalText,
  RPC: z.string().url(),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PROGRAM_ID: optionalText,
  PASANAKU_TEST_MINT: optionalText,
  // AI and Firecrawl credentials are server-only. Endpoints degrade to 503
  // when a key is absent instead of preventing the whole API from starting.
  GROQ_API_KEY: optionalText,
  GROQ_MODEL: z.string().min(1).default("llama-3.3-70b-versatile"),
  GROQ_API_URL: z.string().url().default("https://api.groq.com/openai/v1"),
  FIRECRAWL_API_KEY: optionalText,
  FIRECRAWL_API_URL: z.string().url().default("https://api.firecrawl.dev/v2"),
  // Auxiliary store backend. "memory" is a local-development fallback when no
  // Supabase project is available: data lives in the process and is lost on restart.
  PASANAKU_DB: z.preprocess(emptyToUndefined, z.enum(["supabase", "memory"]).default("supabase")),
}).superRefine((value, ctx) => {
  if (value.PASANAKU_DB === "memory" && value.NODE_ENV === "production") {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["PASANAKU_DB"],
      message: "PASANAKU_DB=memory is for local development only and is not allowed in production",
    });
  }
});

export type Env = z.infer<typeof EnvSchema>;

export function parseEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment variables: ${issues}`);
  }
  return parsed.data;
}

export const env = parseEnv();
