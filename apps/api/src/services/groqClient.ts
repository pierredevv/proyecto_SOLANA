import { env } from "../config/env.js";
import { HttpError } from "../middleware/errorHandler.js";

export function groqConfigured(): boolean {
  return Boolean(env.GROQ_API_KEY);
}

function extractJson(content: string): string {
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return (fenced?.[1] ?? content).trim();
}

/** Calls Groq's OpenAI-compatible chat endpoint and parses a JSON object reply. */
export async function groqJson<T>(system: string, user: string): Promise<T> {
  if (!env.GROQ_API_KEY) {
    throw new HttpError(503, "AI_NOT_CONFIGURED", "Configure GROQ_API_KEY en el backend");
  }

  let response: Response;
  try {
    response = await fetch(`${env.GROQ_API_URL.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: env.GROQ_MODEL,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: AbortSignal.timeout(25_000),
    });
  } catch {
    throw new HttpError(502, "AI_UPSTREAM_ERROR", "No se pudo contactar con el proveedor de AI");
  }

  if (!response.ok) {
    // Do not echo the upstream body: it can contain request metadata.
    throw new HttpError(502, "AI_UPSTREAM_ERROR", `Groq devolvió estado ${response.status}`);
  }

  try {
    const body = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = body.choices?.[0]?.message?.content;
    if (!content) throw new Error("empty response");
    return JSON.parse(extractJson(content)) as T;
  } catch {
    throw new HttpError(502, "AI_INVALID_RESPONSE", "La respuesta de AI no era JSON válido");
  }
}
