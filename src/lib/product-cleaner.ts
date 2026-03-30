// === Product Cleaner — client-side parsing & cleaning ===

export interface RawProduct {
  "NAZWA ORG": string;
  SKU: string;
  Cena: string;
  "Opis ofe": string;
  Stany: number | string;
  EAN: string;
}

export interface CleanProduct {
  original_name: string;
  sku: string;
  clean_description: string;
  dimensions: string;
  color: string;
  price: number;
  price_formatted: string;
  stock: number | null;
  ean: string;
  warnings: string[];
  has_warnings: boolean;
  allegro_title?: string;
}

export interface ProcessingResult {
  success: boolean;
  processed_at: string;
  summary: {
    total: number;
    with_warnings: number;
    out_of_stock: number;
    missing_ean: number;
  };
  products: CleanProduct[];
}

const COLOR_MAP: Record<string, string> = {
  "j. szary": "Jasny szary",
  "j.szary": "Jasny szary",
  "jasnoszary": "Jasny szary",
  "c. szary": "Ciemny szary",
  "c.szary": "Ciemny szary",
  "ciemnoszary": "Ciemny szary",
  "szary": "Szary",
  "beż": "Beżowy",
  "bez": "Beżowy",
  "czarny": "Czarny",
  "biały": "Biały",
  "bialy": "Biały",
  "czerwony": "Czerwony",
  "niebieski": "Niebieski",
  "zielony": "Zielony",
  "brązowy": "Brązowy",
  "brazowy": "Brązowy",
  "granatowy": "Granatowy",
  "kremowy": "Kremowy",
  "różowy": "Różowy",
  "fioletowy": "Fioletowy",
};

function cleanHtml(text: string): string {
  return text
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function parseDescription(raw: string): string {
  if (!raw) return "";

  // Try JSON (embedded Allegro-style JSON)
  try {
    const parsed = JSON.parse(raw);
    if (parsed.sections) {
      return parsed.sections
        .flatMap((s: { items?: { type: string; content: string }[] }) => s.items || [])
        .filter((i: { type: string }) => i.type === "TEXT")
        .map((i: { content: string }) => i.content)
        .join(" ")
        .trim();
    }
  } catch {
    // not JSON — continue
  }

  // HTML or plain text
  return cleanHtml(raw);
}

function extractDimensions(name: string, desc: string): string {
  const combined = `${name} ${desc}`;

  const match = combined.match(/(\d{2,3})\s*[x*×]\s*(\d{2,3})\s*(cm|mm)?/i);
  if (match) {
    let w = parseInt(match[1]);
    let h = parseInt(match[2]);

    // Values like 400x600 = mm → convert to cm
    if (w >= 100 && h >= 100) {
      w = Math.round(w / 10);
      h = Math.round(h / 10);
    }

    return `${w} x ${h} cm`;
  }

  return "Brak danych";
}

function extractColor(name: string): string {
  const lower = name.toLowerCase();

  // Check from longest keys first (avoid partial matches)
  const sortedKeys = Object.keys(COLOR_MAP).sort((a, b) => b.length - a.length);
  for (const key of sortedKeys) {
    if (lower.includes(key)) return COLOR_MAP[key];
  }

  return "Nieokreślony";
}

function cleanPrice(price: string | number): number {
  if (!price) return 0;
  const str = String(price).replace(/[^0-9.,]/g, "").replace(",", ".");
  return parseFloat(str) || 0;
}

function cleanStock(stock: number | string): { value: number | null; warning: string | null } {
  if (typeof stock === "number") {
    return { value: stock, warning: stock === 0 ? "Brak stanu magazynowego" : null };
  }
  const num = parseInt(String(stock));
  if (!isNaN(num)) {
    return { value: num, warning: num === 0 ? "Brak stanu magazynowego" : null };
  }
  return { value: null, warning: `Nieprawidłowa wartość stanu: "${stock}"` };
}

function cleanEAN(ean: string): { value: string; warning: string | null } {
  if (!ean || ean === "BŁĄD_ODCZYTU") {
    return {
      value: "",
      warning: ean === "BŁĄD_ODCZYTU" ? "Błąd odczytu EAN" : "Brak EAN",
    };
  }
  // Validate EAN-13 format
  if (!/^\d{13}$/.test(ean)) {
    return { value: ean, warning: `Nieprawidłowy format EAN: "${ean}"` };
  }
  return { value: ean, warning: null };
}

export function cleanProducts(raw: RawProduct[]): CleanProduct[] {
  return raw.map((p) => {
    const desc = parseDescription(p["Opis ofe"]);
    const dims = extractDimensions(p["NAZWA ORG"] || "", desc);
    const color = extractColor(p["NAZWA ORG"] || "");
    const price = cleanPrice(p["Cena"]);
    const stock = cleanStock(p["Stany"]);
    const ean = cleanEAN(p["EAN"]);

    const warnings = [stock.warning, ean.warning].filter(Boolean) as string[];

    return {
      original_name: p["NAZWA ORG"] || "",
      sku: p["SKU"] || "",
      clean_description: desc,
      dimensions: dims,
      color: color,
      price: price,
      price_formatted: `${price.toFixed(2)} PLN`,
      stock: stock.value,
      ean: ean.value,
      warnings,
      has_warnings: warnings.length > 0,
    };
  });
}

export function buildProcessingResult(products: CleanProduct[]): ProcessingResult {
  return {
    success: true,
    processed_at: new Date().toISOString(),
    summary: {
      total: products.length,
      with_warnings: products.filter((p) => p.has_warnings).length,
      out_of_stock: products.filter((p) => p.stock === 0).length,
      missing_ean: products.filter((p) => !p.ean).length,
    },
    products,
  };
}
