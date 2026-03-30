"use client";

import { useState, useCallback, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { UploadZone } from "@/components/upload-zone";
import { PipelineVisualizer } from "@/components/pipeline-visualizer";
import { StatsBar } from "@/components/stats-bar";
import { FieldMapDisplay } from "@/components/field-map-display";
import { ProductDiffCard } from "@/components/product-diff-card";
import { exportToExcel, exportToCSV } from "@/lib/export";
import type { ApiResponse, ApiProduct, PipelineStep } from "@/lib/types";
import type { CleanProduct } from "@/lib/product-cleaner";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Download,
  RotateCcw,
  Zap,
  FileJson,
  Clock,
  History,
  Trash2,
  Pencil,
  Coins,
} from "lucide-react";

const API_URL = "/api/process";
const HISTORY_KEY = "vautomate_history";
const MAX_HISTORY = 10;

type Status = "idle" | "processing" | "done" | "error";

interface HistoryEntry {
  id: string;
  fileName: string;
  timestamp: string;
  productCount: number;
  avgQuality: number;
  aiCost?: { total_tokens: number; cost_usd: number };
  result: ApiResponse;
  rawData: Record<string, unknown>[];
}

function toExportProducts(products: ApiProduct[]): CleanProduct[] {
  return products.map((p) => ({
    original_name: p.original_name,
    sku: p.sku,
    clean_description: p.clean_description,
    dimensions: p.dimensions,
    color: p.color,
    price: p.price,
    price_formatted: p.price_formatted,
    stock: p.stock,
    ean: p.ean,
    warnings: p.warnings,
    has_warnings: p.has_warnings,
    allegro_title: p.allegro_title,
  }));
}

function isValidHistoryEntry(e: unknown): e is HistoryEntry {
  if (typeof e !== "object" || e === null) return false;
  const entry = e as Record<string, unknown>;
  return (
    typeof entry.id === "string" &&
    typeof entry.fileName === "string" &&
    typeof entry.timestamp === "string" &&
    typeof entry.productCount === "number" &&
    typeof entry.result === "object" &&
    entry.result !== null &&
    Array.isArray((entry.result as Record<string, unknown>).products) &&
    Array.isArray(entry.rawData)
  );
}

function loadHistory(): HistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidHistoryEntry);
  } catch {
    return [];
  }
}

function saveHistory(entries: HistoryEntry[]) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, MAX_HISTORY)));
}

export default function Home() {
  const [rawData, setRawData] = useState<Record<string, unknown>[]>([]);
  const [result, setResult] = useState<ApiResponse | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const [pipelineSteps, setPipelineSteps] = useState<PipelineStep[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  const handleFileLoaded = useCallback(
    (data: Record<string, unknown>[], name: string) => {
      setRawData(data);
      setFileName(name);
      setError("");
      setShowHistory(false);
      processData(data, name);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  async function processData(data: Record<string, unknown>[], fName?: string) {
    setStatus("processing");
    setError("");

    const steps: PipelineStep[] = [
      { name: "Walidacja schematu", status: "running" },
      { name: "Czyszczenie danych", status: "pending" },
      { name: "Prompt AI", status: "pending" },
      { name: "Generowanie tytułów", status: "pending" },
      { name: "Odpowiedź", status: "pending" },
    ];
    setPipelineSteps([...steps]);

    try {
      await delay(300);
      steps[0].status = "done";
      steps[1].status = "running";
      setPipelineSteps([...steps]);

      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => null);
        throw new Error(errBody?.message || `HTTP ${response.status}: ${response.statusText}`);
      }

      const apiResult: ApiResponse = await response.json();

      if (!apiResult.success) {
        throw new Error(apiResult.message || "Przetwarzanie nie powiodło się");
      }

      if (apiResult.pipeline_steps?.length) {
        setPipelineSteps(apiResult.pipeline_steps);
      } else {
        steps.forEach((s) => (s.status = "done"));
        setPipelineSteps([...steps]);
      }

      setResult(apiResult);
      setStatus("done");

      // Save to history
      const entry: HistoryEntry = {
        id: Date.now().toString(),
        fileName: fName || fileName,
        timestamp: new Date().toISOString(),
        productCount: apiResult.summary?.total || 0,
        avgQuality: apiResult.summary?.avg_quality || 0,
        aiCost: apiResult.ai_cost ? { total_tokens: apiResult.ai_cost.total_tokens, cost_usd: apiResult.ai_cost.cost_usd } : undefined,
        result: apiResult,
        rawData: data,
      };
      const updated = [entry, ...loadHistory().filter((e) => e.id !== entry.id)].slice(0, MAX_HISTORY);
      saveHistory(updated);
      setHistory(updated);
    } catch (err) {
      steps.forEach((s) => {
        if (s.status === "running" || s.status === "pending") s.status = "error";
      });
      setPipelineSteps([...steps]);
      setError(err instanceof Error ? err.message : "Nieznany błąd");
      setStatus("error");
    }
  }

  const reset = () => {
    setRawData([]);
    setResult(null);
    setStatus("idle");
    setError("");
    setFileName("");
    setPipelineSteps([]);
  };

  const loadFromHistory = (entry: HistoryEntry) => {
    setRawData(entry.rawData);
    setResult(entry.result);
    setFileName(entry.fileName);
    setStatus("done");
    setError("");
    setShowHistory(false);
    if (entry.result.pipeline_steps?.length) {
      setPipelineSteps(entry.result.pipeline_steps);
    }
  };

  const clearHistory = () => {
    saveHistory([]);
    setHistory([]);
  };

  const updateProduct = (index: number, field: keyof ApiProduct, value: string) => {
    if (!result?.products) return;
    const updated = [...result.products];
    const p = { ...updated[index] };

    if (field === "allegro_title") {
      const v = value.substring(0, 200);
      p.allegro_title = v ? v.charAt(0).toUpperCase() + v.slice(1) : v;
    }
    else if (field === "sku") p.sku = value.substring(0, 50);
    else if (field === "price") {
      const num = parseFloat(value.replace(",", "."));
      if (!isNaN(num)) {
        p.price = num;
        p.price_formatted = num.toFixed(2) + " PLN";
      }
    } else if (field === "stock") {
      const num = parseInt(value, 10);
      p.stock = isNaN(num) ? null : num;
      p.warnings = p.warnings.filter((w) => !w.toLowerCase().includes("stan") && !w.toLowerCase().includes("stock"));
      if (isNaN(num) || num === 0) p.warnings.push("Brak stanu magazynowego");
      else if (num < 0) p.warnings.push("Ujemny stan magazynowy: " + num);
      p.has_warnings = p.warnings.length > 0;
      if (p.quality_score) p.quality_score = { ...p.quality_score, has_stock: num > 0, total: calcQualityTotal({ ...p, stock: p.stock }) };
    } else if (field === "ean") {
      p.ean = value.substring(0, 14);
      p.warnings = p.warnings.filter((w) => !w.includes("EAN"));
      if (!value) p.warnings.push("Brak EAN");
      else if (!/^\d{8,14}$/.test(value)) p.warnings.push(`Nieprawidłowy format EAN: "${value}"`);
      p.has_warnings = p.warnings.length > 0;
      if (p.quality_score) p.quality_score = { ...p.quality_score, has_ean: /^\d{8,14}$/.test(value), total: calcQualityTotal(p, value) };
    } else if (field === "color") {
      p.color = value;
      if (p.quality_score) p.quality_score = { ...p.quality_score, has_color: value !== "Nieokreślony" && value.length > 0, total: calcQualityTotal(p) };
    } else if (field === "dimensions") {
      p.dimensions = value;
      if (p.quality_score) p.quality_score = { ...p.quality_score, has_dimensions: value !== "Brak danych" && value.length > 0, total: calcQualityTotal(p) };
    }

    updated[index] = p;
    setResult({ ...result, products: updated });
  };

  const summary = result?.summary;
  const products = result?.products || [];
  const fieldMap = result?.field_map;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border/40 bg-card/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="mx-auto max-w-[1400px] px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-primary flex items-center justify-center">
              <span className="text-primary-foreground font-bold text-sm">vA</span>
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight">Product Cleaner</h1>
              <p className="text-[11px] text-muted-foreground">
                Marketplace Data Pipeline — n8n + AI
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {result?.processing_time_ms !== undefined && result.processing_time_ms > 0 && (
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {result.processing_time_ms}ms
              </span>
            )}
            {result?.ai_cost && result.ai_cost.total_tokens > 0 && (
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Coins className="h-3 w-3" />
                {result.ai_cost.total_tokens} tok · ${result.ai_cost.cost_usd.toFixed(4)}
              </span>
            )}
            {result?.ai_fallback && (
              <Badge variant="outline" className="text-amber-500 border-amber-500/30 text-[10px]">
                Fallback mode
              </Badge>
            )}
            {history.length > 0 && status === "idle" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowHistory(!showHistory)}
                className="gap-1.5"
              >
                <History className="h-3.5 w-3.5" />
                Historia ({history.length})
              </Button>
            )}
            {status !== "idle" && (
              <Button variant="ghost" size="sm" onClick={reset} className="gap-1.5">
                <RotateCcw className="h-3.5 w-3.5" />
                Nowy import
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto max-w-[1400px] w-full px-6 py-6 space-y-5">
        {/* Upload Zone */}
        {status === "idle" && !showHistory && <UploadZone onFileLoaded={handleFileLoaded} />}

        {/* History Panel */}
        {showHistory && status === "idle" && (
          <Card>
            <CardContent className="py-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <History className="h-4 w-4" />
                  Historia importów
                </h3>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setShowHistory(false)}>
                    Wróć do uploadu
                  </Button>
                  <Button variant="ghost" size="sm" onClick={clearHistory} className="text-destructive">
                    <Trash2 className="h-3.5 w-3.5 mr-1" />
                    Wyczyść
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                {history.map((entry) => (
                  <button
                    key={entry.id}
                    onClick={() => loadFromHistory(entry)}
                    className="w-full text-left px-3 py-2.5 rounded-lg bg-muted/50 hover:bg-muted transition-colors flex items-center justify-between"
                  >
                    <div>
                      <span className="text-sm font-medium">{entry.fileName}</span>
                      <span className="block text-[11px] text-muted-foreground">
                        {new Date(entry.timestamp).toLocaleString("pl-PL")} &middot;{" "}
                        {entry.productCount} produktów &middot; Jakość: {entry.avgQuality}/100
                        {entry.aiCost && entry.aiCost.cost_usd > 0 && (
                          <> &middot; ${entry.aiCost.cost_usd.toFixed(4)} &middot; {entry.aiCost.total_tokens} tok</>
                        )}
                      </span>
                    </div>
                    <Badge variant="outline" className="text-xs shrink-0">
                      Załaduj
                    </Badge>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Error */}
        {error && (
          <Card className="border-destructive/50 bg-destructive/5">
            <CardContent className="py-4 flex items-center gap-2">
              <p className="text-sm text-destructive">{error}</p>
              <Button variant="outline" size="sm" onClick={reset} className="ml-auto shrink-0">
                Spróbuj ponownie
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Pipeline Visualizer */}
        {pipelineSteps.length > 0 && (
          <Card>
            <CardContent className="py-2">
              <PipelineVisualizer steps={pipelineSteps} />
            </CardContent>
          </Card>
        )}

        {/* Stats Bar */}
        {summary && (
          <StatsBar
            total={summary.total}
            withWarnings={summary.with_warnings}
            outOfStock={summary.out_of_stock}
            missingEan={summary.missing_ean}
            avgQuality={summary.avg_quality ?? 0}
          />
        )}

        {/* Main Content with Sidebar */}
        {status === "done" && result && (
          <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-5">
            {/* Sidebar */}
            <div className="space-y-4">
              {fieldMap && (
                <Card>
                  <CardContent className="py-4">
                    <FieldMapDisplay fieldMap={fieldMap} />
                  </CardContent>
                </Card>
              )}

              {products.some((p) => p.has_warnings) && (
                <Card>
                  <CardContent className="py-4 space-y-2">
                    <h3 className="text-sm font-semibold">Ostrzeżenia</h3>
                    <ScrollArea className="max-h-[500px]">
                      <div className="space-y-2">
                        {products
                          .filter((p) => p.has_warnings)
                          .map((p, idx) => (
                            <div key={p.sku || idx} className="text-xs">
                              <span className="font-mono text-muted-foreground">
                                {p.sku || `Produkt #${idx + 1}`}
                              </span>
                              <div className="flex flex-wrap gap-1 mt-0.5">
                                {p.warnings.map((w, i) => (
                                  <Badge
                                    key={i}
                                    variant="outline"
                                    className="text-amber-500 border-amber-500/30 text-[10px]"
                                  >
                                    {w}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          ))}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardContent className="py-4 space-y-2">
                  <h3 className="text-sm font-semibold">Eksport</h3>
                  <div className="space-y-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full justify-start gap-2"
                      onClick={() => exportToExcel(toExportProducts(products))}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Pobierz XLSX
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full justify-start gap-2"
                      onClick={() => exportToCSV(toExportProducts(products))}
                    >
                      <Download className="h-3.5 w-3.5" />
                      Pobierz CSV
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Main Content */}
            <Tabs defaultValue="results" className="w-full min-w-0">
              <TabsList>
                <TabsTrigger value="results" className="gap-1.5">
                  <Zap className="h-3.5 w-3.5" />
                  Wyniki
                </TabsTrigger>
                <TabsTrigger value="comparison">Porównanie</TabsTrigger>
                <TabsTrigger value="raw" className="gap-1.5">
                  <FileJson className="h-3.5 w-3.5" />
                  Raw JSON
                </TabsTrigger>
              </TabsList>

              <TabsContent value="results" className="mt-4">
                <ResultsTable products={products} onUpdate={updateProduct} />
              </TabsContent>

              <TabsContent value="comparison" className="mt-4">
                <div className="space-y-4">
                  {products.map((p, i) => (
                    <ProductDiffCard key={p.sku || i} raw={rawData[i] || {}} product={p} onUpdate={(field, val) => updateProduct(i, field, val)} />
                  ))}
                </div>
              </TabsContent>

              <TabsContent value="raw" className="mt-4">
                <Card>
                  <CardContent className="py-4">
                    <pre className="text-xs font-mono overflow-x-auto whitespace-pre-wrap text-muted-foreground max-h-[600px] overflow-y-auto">
                      {JSON.stringify(result, null, 2)}
                    </pre>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        )}

        {/* Loading state */}
        {status === "processing" && !error && (
          <Card>
            <CardContent className="flex items-center justify-center py-16 gap-3">
              <div className="h-5 w-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <div className="text-center">
                <p className="text-sm font-medium">Przetwarzanie przez n8n pipeline...</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {fileName && (
                    <>
                      Plik: <span className="font-mono">{fileName}</span> &middot;{" "}
                    </>
                  )}
                  {rawData.length} produktów
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 mt-auto">
        <div className="mx-auto max-w-[1400px] px-6 py-3 flex items-center justify-between text-[11px] text-muted-foreground">
          <span>Product Cleaner v2.0 — vAutomate Pipeline</span>
          <span>Powered by n8n + OpenAI GPT-4.1-mini</span>
        </div>
      </footer>
    </div>
  );
}

// --- Inline Editable Cell ---

function EditableCell({
  value,
  onSave,
  className = "",
  mono = false,
}: {
  value: string;
  onSave: (val: string) => void;
  className?: string;
  mono?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  if (!editing) {
    return (
      <div
        className={`group flex items-center gap-1 cursor-pointer rounded px-1 -mx-1 hover:bg-muted/60 transition-colors ${className}`}
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
      >
        <span className={`${mono ? "font-mono" : ""} break-words`}>{value || "—"}</span>
        <Pencil className="h-3 w-3 text-muted-foreground/0 group-hover:text-muted-foreground/60 shrink-0 transition-opacity" />
      </div>
    );
  }

  return (
    <input
      autoFocus
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        onSave(draft);
        setEditing(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          onSave(draft);
          setEditing(false);
        } else if (e.key === "Escape") {
          setDraft(value);
          setEditing(false);
        } else if (e.key === "Tab") {
          onSave(draft);
          setEditing(false);
        }
      }}
      className={`w-full bg-muted/60 border border-border rounded px-1.5 py-0.5 text-sm outline-none focus:ring-1 focus:ring-primary ${
        mono ? "font-mono" : ""
      }`}
    />
  );
}

// --- Results Table ---

function ResultsTable({
  products,
  onUpdate,
}: {
  products: ApiProduct[];
  onUpdate: (index: number, field: keyof ApiProduct, value: string) => void;
}) {
  return (
    <Card>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[120px]">SKU</TableHead>
              <TableHead className="min-w-[200px]">Tytuł Allegro</TableHead>
              <TableHead className="min-w-[250px]">Opis</TableHead>
              <TableHead className="w-[110px]">Kolor</TableHead>
              <TableHead className="w-[120px]">Wymiary</TableHead>
              <TableHead className="text-right w-[90px]">Cena</TableHead>
              <TableHead className="text-right w-[70px]">Stan</TableHead>
              <TableHead className="w-[130px]">EAN</TableHead>
              <TableHead className="text-center w-[70px]">Jakość</TableHead>
              <TableHead className="w-[110px]">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((p, idx) => (
              <TableRow key={p.sku || idx}>
                <TableCell>
                  <EditableCell
                    value={p.sku}
                    onSave={(v) => onUpdate(idx, "sku", v)}
                    className="text-xs"
                    mono
                  />
                </TableCell>
                <TableCell>
                  <div className="min-w-0">
                    <EditableCell
                      value={p.allegro_title}
                      onSave={(v) => onUpdate(idx, "allegro_title", v)}
                      className="text-sm font-medium"
                    />
                    <span className="block text-[10px] text-muted-foreground mt-0.5">
                      {p.allegro_title?.length || 0}/75 zn
                      {(p.allegro_title?.length || 0) > 75 && (
                        <span className="text-destructive ml-1">za długi!</span>
                      )}
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="text-xs text-muted-foreground max-h-[100px] overflow-y-auto min-w-[250px]">
                    {p.clean_description || "—"}
                  </div>
                </TableCell>
                <TableCell>
                  <EditableCell
                    value={p.color}
                    onSave={(v) => onUpdate(idx, "color", v)}
                    className="text-xs"
                  />
                </TableCell>
                <TableCell>
                  <EditableCell
                    value={p.dimensions}
                    onSave={(v) => onUpdate(idx, "dimensions", v)}
                    className="text-sm"
                  />
                </TableCell>
                <TableCell className="text-right">
                  <EditableCell
                    value={p.price_formatted}
                    onSave={(v) => onUpdate(idx, "price", v)}
                    className="text-sm justify-end"
                    mono
                  />
                </TableCell>
                <TableCell className="text-right">
                  <EditableCell
                    value={p.stock !== null ? String(p.stock) : "?"}
                    onSave={(v) => onUpdate(idx, "stock", v)}
                    className="text-sm justify-end"
                    mono
                  />
                </TableCell>
                <TableCell>
                  <EditableCell
                    value={p.ean}
                    onSave={(v) => onUpdate(idx, "ean", v)}
                    className="text-xs"
                    mono
                  />
                </TableCell>
                <TableCell className="text-center">
                  <QualityDot score={p.quality_score?.total ?? 0} />
                </TableCell>
                <TableCell>
                  {p.has_warnings ? (
                    <Popover>
                      <PopoverTrigger className="cursor-pointer">
                          <Badge
                            variant="outline"
                            className="text-amber-500 border-amber-500/30 text-[10px] hover:bg-amber-500/10 transition-colors"
                          >
                            {p.warnings.length} ostrz.
                          </Badge>
                      </PopoverTrigger>
                      <PopoverContent className="w-72 p-3" side="left">
                        <p className="text-xs font-semibold mb-2">Ostrzeżenia — {p.sku}</p>
                        <ul className="space-y-1">
                          {p.warnings.map((w, i) => (
                            <li key={i} className="text-xs text-amber-500 flex items-start gap-1.5">
                              <span className="shrink-0 mt-0.5">•</span>
                              {w}
                            </li>
                          ))}
                        </ul>
                      </PopoverContent>
                    </Popover>
                  ) : (
                    <Badge
                      variant="outline"
                      className="text-emerald-500 border-emerald-500/30 text-[10px]"
                    >
                      OK
                    </Badge>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-[10px] text-muted-foreground text-center py-1.5">← Przewiń tabelę w prawo, aby zobaczyć więcej kolumn →</p>
    </Card>
  );
}

function QualityDot({ score }: { score: number }) {
  const color =
    score >= 80 ? "bg-emerald-500" : score >= 50 ? "bg-amber-500" : "bg-destructive";
  return (
    <div className="flex items-center justify-center gap-1.5">
      <div className={`h-2 w-2 rounded-full ${color}`} />
      <span className="text-xs font-mono">{score}</span>
    </div>
  );
}

function calcQualityTotal(p: ApiProduct, newEan?: string): number {
  let t = 0;
  if ((newEan ?? p.ean) && /^\d{8,14}$/.test(newEan ?? p.ean)) t += 20;
  if (p.stock !== null && p.stock > 0) t += 20;
  if (p.clean_description?.length > 50) t += 20;
  if (p.dimensions !== "Brak danych") t += 20;
  if (p.color !== "Nieokreślony") t += 20;
  return t;
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
