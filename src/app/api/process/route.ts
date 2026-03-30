import { NextRequest, NextResponse } from "next/server";

const WEBHOOK_URL = process.env.N8N_WEBHOOK_URL;
const MAX_PRODUCTS = 500;
const MAX_BODY_BYTES = 5 * 1024 * 1024; // 5 MB
const WEBHOOK_TIMEOUT = 60_000;
const RATE_LIMIT_WINDOW = 60_000; // 1 minute
const RATE_LIMIT_MAX = 10;

// In-memory rate limiter (per-instance, resets on deploy — good enough for demo)
const hits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const window = hits.get(ip)?.filter((t) => now - t < RATE_LIMIT_WINDOW) || [];
  window.push(now);
  hits.set(ip, window);
  return window.length > RATE_LIMIT_MAX;
}

function getClientIp(req: NextRequest): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

export async function POST(req: NextRequest) {
  if (!WEBHOOK_URL || !/^https?:\/\//i.test(WEBHOOK_URL)) {
    return NextResponse.json(
      { success: false, error: "SERVER_CONFIG", message: "Webhook URL not configured" },
      { status: 500 }
    );
  }

  // Rate limit
  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { success: false, error: "RATE_LIMITED", message: "Zbyt wiele żądań — spróbuj za minutę" },
      { status: 429 }
    );
  }

  // Content-Type enforcement
  const contentType = req.headers.get("content-type");
  if (!contentType?.includes("application/json")) {
    return NextResponse.json(
      { success: false, error: "INVALID_CONTENT_TYPE", message: "Content-Type must be application/json" },
      { status: 415 }
    );
  }

  // Body size check
  const contentLength = req.headers.get("content-length");
  if (contentLength && parseInt(contentLength, 10) > MAX_BODY_BYTES) {
    return NextResponse.json(
      { success: false, error: "PAYLOAD_TOO_LARGE", message: "Plik za duży (max 5 MB)" },
      { status: 413 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: "INVALID_JSON", message: "Nieprawidłowy format JSON" },
      { status: 400 }
    );
  }

  // Basic validation
  const data = Array.isArray(body) ? body : [body];
  if (data.length === 0) {
    return NextResponse.json(
      { success: false, error: "EMPTY_INPUT", message: "Brak produktów" },
      { status: 400 }
    );
  }
  if (data.length > MAX_PRODUCTS) {
    return NextResponse.json(
      { success: false, error: "TOO_MANY", message: `Max ${MAX_PRODUCTS} produktów` },
      { status: 400 }
    );
  }

  // Input sanitization: each item must be a plain object, block prototype pollution
  const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);
  for (const item of data) {
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      return NextResponse.json(
        { success: false, error: "INVALID_ITEM", message: "Każdy element musi być obiektem JSON" },
        { status: 400 }
      );
    }
    for (const key of Object.keys(item as Record<string, unknown>)) {
      if (BLOCKED_KEYS.has(key)) {
        return NextResponse.json(
          { success: false, error: "BLOCKED_KEY", message: "Niedozwolony klucz w danych" },
          { status: 400 }
        );
      }
    }
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT);

    const response = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const errBody = await response.json().catch(() => null);
      return NextResponse.json(
        {
          success: false,
          error: "WEBHOOK_ERROR",
          message: errBody?.message || `Webhook returned ${response.status}`,
        },
        { status: 502 }
      );
    }

    const result = await response.json();

    // Response field whitelist — only pass known fields to client
    const ALLOWED_FIELDS = new Set([
      "success", "processed_at", "processing_time_ms", "ai_fallback", "ai_cost",
      "field_map", "pipeline_steps", "summary", "products", "message", "error",
    ]);
    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(result)) {
      if (ALLOWED_FIELDS.has(key)) sanitized[key] = value;
    }
    return NextResponse.json(sanitized);
  } catch (err) {
    const message =
      err instanceof Error && err.name === "AbortError"
        ? "Webhook timeout (60s)"
        : err instanceof Error
        ? err.message
        : "Nieznany błąd";

    return NextResponse.json(
      { success: false, error: "WEBHOOK_FAILED", message },
      { status: 502 }
    );
  }
}
