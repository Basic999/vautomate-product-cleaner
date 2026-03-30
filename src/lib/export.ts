import * as XLSX from "xlsx";
import { saveAs } from "file-saver";
import type { CleanProduct } from "./product-cleaner";

interface ExportRow {
  SKU: string;
  "Tytuł Allegro": string;
  "Nazwa oryginalna": string;
  Kolor: string;
  Wymiary: string;
  "Cena (PLN)": number;
  Stan: number | string;
  EAN: string;
  Opis: string;
  Ostrzeżenia: string;
}

// Prevent spreadsheet formula injection
function safe(val: string): string {
  if (/^[=+\-@\t\r]/.test(val)) return `'${val}`;
  return val;
}

function toRows(products: CleanProduct[]): ExportRow[] {
  return products.map((p) => ({
    SKU: safe(p.sku),
    "Tytuł Allegro": safe(p.allegro_title || ""),
    "Nazwa oryginalna": safe(p.original_name),
    Kolor: safe(p.color),
    Wymiary: safe(p.dimensions),
    "Cena (PLN)": p.price,
    Stan: p.stock ?? "Brak danych",
    EAN: safe(p.ean || "Brak"),
    Opis: safe(p.clean_description),
    Ostrzeżenia: safe(p.warnings.join("; ")),
  }));
}

export function exportToExcel(products: CleanProduct[], filename = "oczyszczone-produkty") {
  const rows = toRows(products);
  const ws = XLSX.utils.json_to_sheet(rows);

  // Column widths
  ws["!cols"] = [
    { wch: 18 }, // SKU
    { wch: 50 }, // Tytuł Allegro
    { wch: 45 }, // Nazwa oryginalna
    { wch: 15 }, // Kolor
    { wch: 15 }, // Wymiary
    { wch: 12 }, // Cena
    { wch: 12 }, // Stan
    { wch: 16 }, // EAN
    { wch: 60 }, // Opis
    { wch: 30 }, // Ostrzeżenia
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Produkty");

  const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  const blob = new Blob([buf], { type: "application/octet-stream" });
  saveAs(blob, `${filename}.xlsx`);
}

export function exportToCSV(products: CleanProduct[], filename = "oczyszczone-produkty") {
  const rows = toRows(products);
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws, { FS: ";" });

  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
  saveAs(blob, `${filename}.csv`);
}
