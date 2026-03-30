"use client";

import { useState, useCallback } from "react";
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
import { Separator } from "@/components/ui/separator";
import { UploadZone } from "@/components/upload-zone";
import { PipelineVisualizer } from "@/components/pipeline-visualizer";
import { StatsBar } from "@/components/stats-bar";
import { FieldMapDisplay } from "@/components/field-map-display";
import { ProductDiffCard } from "@/components/product-diff-card";
import { exportToExcel, exportToCSV } from "@/lib/export";
import type { ApiResponse, ApiProduct, PipelineStep, FieldMap } from "@/lib/types";
import type { CleanProduct } from "@/lib/product-cleaner";
import { Download, RotateCcw, Zap, FileJson, Clock } from "lucide-react";

const N8N_WEBHOOK_URL = process.env.NEXT_PUBLIC_N8N_WEBHOOK_URL || "";

type Status = "idle" | "uploading" | "processing" | "done" | "error";

// Bridge: convert ApiProduct to CleanProduct for export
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

export default function Home() {
  const [rawData, setRawData] = useState<Record<string, unknown>[]>([]);
  const [result, setResult] = useState<ApiResponse | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  const [fileName, setFileName] = useState("");
  const [pipelineSteps, setPipelineSteps] = useState<PipelineStep[]>([]);

  const handleFileLoaded = useCallback(
    (data: Record<string, unknown>[], name: string) => {
      setRawData(data);
      setFileName(name);
      setError("");
      processData(data);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  async function processData(data: Record<string, unknown>[]) {
    setStatus("processing");
    setError("");

    // Show pipeline animation
    const steps: PipelineStep[] = [
      { name: "Walidacja schematu", status: "running" },
      { name: "Czyszczenie danych", status: "pending" },
      { name: "Prompt AI", status: "pending" },
      { name: "Generowanie tytułów", status: "pending" },
      { name: "Odpowiedź", status: "pending" },
    ];
    setPipelineSteps([...steps]);

    try {
      if (!N8N_WEBHOOK_URL) {
        throw new Error("Brak URL webhooka n8n (NEXT_PUBLIC_N8N_WEBHOOK_URL)");
      }

      // Animate step 1
      await delay(300);
      steps[0].status = "done";
      steps[1].status = "running";
      setPipelineSteps([...steps]);

      const response = await fetch(N8N_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => null);
        throw new Error(
          errBody?.message || `HTTP ${response.status}: ${response.statusText}`
        );
      }

      const apiResult: ApiResponse = await response.json();

      if (!apiResult.success) {
        throw new Error(apiResult.message || "Przetwarzanie nie powiodło się");
      }

      // Update pipeline with actual steps from API
      if (apiResult.pipeline_steps?.length) {
        setPipelineSteps(apiResult.pipeline_steps);
      } else {
        // Mark all as done
        steps.forEach((s) => (s.status = "done"));
        setPipelineSteps([...steps]);
      }

      setResult(apiResult);
      setStatus("done");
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
            {result?.processing_time_ms && (
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {result.processing_time_ms}ms
              </span>
            )}
            {result?.ai_fallback && (
              <Badge variant="outline" className="text-amber-500 border-amber-500/30 text-[10px]">
                Fallback mode
              </Badge>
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
        {status === "idle" && <UploadZone onFileLoaded={handleFileLoaded} />}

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

        {/* Main Content with optional Sidebar */}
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

              {/* Warnings Summary */}
              {products.some((p) => p.has_warnings) && (
                <Card>
                  <CardContent className="py-4 space-y-2">
                    <h3 className="text-sm font-semibold">Ostrzeżenia</h3>
                    <ScrollArea className="max-h-[200px]">
                      <div className="space-y-1.5">
                        {products
                          .filter((p) => p.has_warnings)
                          .map((p) => (
                            <div key={p.sku} className="text-xs">
                              <span className="font-mono text-muted-foreground">{p.sku}</span>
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

              {/* Export */}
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
            <Tabs defaultValue="results" className="w-full">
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
                <ResultsTable products={products} />
              </TabsContent>

              <TabsContent value="comparison" className="mt-4">
                <div className="space-y-4">
                  {products.map((p, i) => (
                    <ProductDiffCard key={p.sku || i} raw={rawData[i] || {}} product={p} />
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
                  {fileName && <>Plik: <span className="font-mono">{fileName}</span> &middot; </>}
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
          <span>Powered by n8n + OpenAI GPT-4.1</span>
        </div>
      </footer>
    </div>
  );
}

// --- Results Table ---

function ResultsTable({ products }: { products: ApiProduct[] }) {
  return (
    <Card>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[130px]">SKU</TableHead>
              <TableHead>Tytuł Allegro</TableHead>
              <TableHead>Kolor</TableHead>
              <TableHead>Wymiary</TableHead>
              <TableHead className="text-right">Cena</TableHead>
              <TableHead className="text-right">Stan</TableHead>
              <TableHead>EAN</TableHead>
              <TableHead className="text-center">Jakość</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.map((p) => (
              <TableRow key={p.sku}>
                <TableCell className="font-mono text-xs">{p.sku}</TableCell>
                <TableCell className="max-w-[280px]">
                  <div>
                    <span className="font-medium text-sm">{p.allegro_title}</span>
                    <span className="block text-[10px] text-muted-foreground mt-0.5">
                      {p.allegro_title?.length || 0}/75 zn
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="secondary" className="text-xs">
                    {p.color}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm">{p.dimensions}</TableCell>
                <TableCell className="text-right font-mono text-sm">{p.price_formatted}</TableCell>
                <TableCell className="text-right font-mono text-sm">
                  {p.stock !== null ? (
                    p.stock
                  ) : (
                    <span className="text-amber-500">?</span>
                  )}
                </TableCell>
                <TableCell className="font-mono text-xs">
                  {p.ean || <span className="text-muted-foreground">—</span>}
                </TableCell>
                <TableCell className="text-center">
                  <QualityDot score={p.quality_score?.total ?? 0} />
                </TableCell>
                <TableCell>
                  {p.has_warnings ? (
                    <Badge
                      variant="outline"
                      className="text-amber-500 border-amber-500/30 text-[10px]"
                    >
                      {p.warnings.length} ostrz.
                    </Badge>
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
    </Card>
  );
}

function QualityDot({ score }: { score: number }) {
  const color =
    score >= 80
      ? "bg-emerald-500"
      : score >= 50
      ? "bg-amber-500"
      : "bg-destructive";

  return (
    <div className="flex items-center justify-center gap-1.5">
      <div className={`h-2 w-2 rounded-full ${color}`} />
      <span className="text-xs font-mono">{score}</span>
    </div>
  );
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
