import { NextRequest, NextResponse } from "next/server";

const WEBHOOK_URL = process.env.N8N_WEBHOOK_URL;
const MAX_PRODUCTS = 500;
const WEBHOOK_TIMEOUT = 60_000;

export async function POST(req: NextRequest) {
  if (!WEBHOOK_URL) {
    return NextResponse.json(
      { success: false, error: "SERVER_CONFIG", message: "Webhook URL not configured" },
      { status: 500 }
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
    return NextResponse.json(result);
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
