import { env } from "../config/env.js";
import { HttpError } from "../middleware/errorHandler.js";
import type { SourceMetadata } from "../agent/types.js";

export function firecrawlConfigured(): boolean {
  return Boolean(env.FIRECRAWL_API_KEY);
}

/** Only public HTTP(S) URLs are accepted. Extracted text is always untrusted data. */
export function assertPublicHttpUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new HttpError(400, "INVALID_URL", "La URL no es válida");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new HttpError(400, "INVALID_URL", "Solo se permiten URLs http/https");
  }

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host === "::1" ||
    host === "0.0.0.0" ||
    host === "169.254.169.254" ||
    host.endsWith(".localhost")
  ) {
    throw new HttpError(400, "INVALID_URL", "No se permiten direcciones locales o de metadata");
  }

  const parts = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (parts) {
    const [a, b] = [Number(parts[1]), Number(parts[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31)
    ) {
      throw new HttpError(400, "INVALID_URL", "No se permiten direcciones IP privadas");
    }
  }

  return url;
}

async function fetchDocument(raw: string): Promise<{ source: SourceMetadata; text: string }> {
  if (!env.FIRECRAWL_API_KEY) {
    throw new HttpError(503, "FIRECRAWL_NOT_CONFIGURED", "Configure FIRECRAWL_API_KEY en el backend");
  }
  const target = assertPublicHttpUrl(raw);

  let response: Response;
  try {
    response = await fetch(`${env.FIRECRAWL_API_URL.replace(/\/$/, "")}/scrape`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.FIRECRAWL_API_KEY}`,
      },
      body: JSON.stringify({ url: target.toString(), formats: ["markdown"] }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new HttpError(502, "FIRECRAWL_UPSTREAM_ERROR", "No se pudo contactar con Firecrawl");
  }

  if (!response.ok) {
    throw new HttpError(502, "FIRECRAWL_UPSTREAM_ERROR", `Firecrawl devolvió estado ${response.status}`);
  }

  try {
    const body = (await response.json()) as {
      success?: boolean;
      data?: { markdown?: string; metadata?: { title?: string } };
    };
    const markdown = body.data?.markdown?.trim();
    if (!body.success || !markdown) throw new Error("empty document");
    return {
      source: {
        url: target.toString(),
        title: body.data?.metadata?.title ?? null,
        contentLength: markdown.length,
        excerpt: markdown.slice(0, 300),
      },
      text: markdown.slice(0, 24_000),
    };
  } catch {
    throw new HttpError(502, "FIRECRAWL_INVALID_RESPONSE", "Firecrawl no devolvió contenido utilizable");
  }
}

/** Scrapes a public source through Firecrawl. Credentials stay on the server. */
export async function scrapeUrl(raw: string): Promise<SourceMetadata> {
  return (await fetchDocument(raw)).source;
}

/** Full normalized text for AI analysis; never sent to the frontend. */
export async function scrapeForAnalysis(raw: string) {
  return fetchDocument(raw);
}
