"use client";

import { useCallback, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Upload, FileJson, AlertCircle, Scan, Sparkles, Download, ShieldCheck } from "lucide-react";

interface UploadZoneProps {
  onFileLoaded: (data: Record<string, unknown>[], fileName: string) => void;
}

const FEATURES = [
  { icon: Scan, title: "Auto-detekcja schematu", desc: "Rozpoznaje kolumny z dowolnego eksportu" },
  { icon: Sparkles, title: "AI czyszczenie danych", desc: "GPT generuje tytuły Allegro" },
  { icon: ShieldCheck, title: "Walidacja jakości", desc: "Scoring EAN, stanu, wymiarów, kolorów" },
  { icon: Download, title: "Eksport XLSX / CSV", desc: "Gotowe do importu na marketplace" },
];

export function UploadZone({ onFileLoaded }: UploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string>("");

  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

  const processFile = useCallback(
    (file: File) => {
      setError("");
      if (!file.name.endsWith(".json")) {
        setError("Obsługiwany format: .json");
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        setError("Plik jest za duży (max 5 MB)");
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const json = JSON.parse(e.target?.result as string);
          const data = Array.isArray(json) ? json : [json];
          if (data.length === 0) {
            setError("Plik jest pusty");
            return;
          }
          onFileLoaded(data, file.name);
        } catch {
          setError("Nieprawidłowy format JSON");
        }
      };
      reader.readAsText(file);
    },
    [onFileLoaded]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) processFile(file);
    },
    [processFile]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => setIsDragging(false), []);

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="text-center space-y-2 pt-4">
        <h2 className="text-2xl font-bold tracking-tight">
          Wyczyść dane produktowe w sekundy
        </h2>
        <p className="text-sm text-muted-foreground max-w-lg mx-auto">
          Wgraj eksport z dowolnego systemu — pipeline automatycznie wykryje schemat,
          wyczyści dane i wygeneruje gotowe do publikacji tytuły.
        </p>
      </div>

      {/* Features grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-3xl mx-auto">
        {FEATURES.map((f) => (
          <div key={f.title} className="flex flex-col items-center text-center gap-2 p-3 rounded-xl bg-muted/40">
            <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center">
              <f.icon className="h-4.5 w-4.5 text-primary" />
            </div>
            <div>
              <p className="text-xs font-semibold leading-tight">{f.title}</p>
              <p className="text-[10px] text-muted-foreground leading-tight mt-0.5">{f.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Drop zone */}
      <Card
        className={`border-dashed border-2 transition-all duration-200 max-w-2xl mx-auto ${
          isDragging
            ? "border-primary bg-primary/5 scale-[1.01]"
            : "border-border/60 hover:border-primary/40"
        }`}
      >
        <CardContent
          className="flex flex-col items-center justify-center py-12 gap-4"
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          <div
            className={`h-14 w-14 rounded-2xl flex items-center justify-center transition-colors ${
              isDragging ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
            }`}
          >
            {isDragging ? <FileJson className="h-7 w-7" /> : <Upload className="h-7 w-7" />}
          </div>
          <div className="text-center space-y-1">
            <p className="text-sm font-medium">
              {isDragging ? "Upuść plik tutaj" : "Przeciągnij plik JSON lub kliknij poniżej"}
            </p>
            <p className="text-xs text-muted-foreground">
              Obsługuje dowolny schemat — BaseLinker, Allegro, własny eksport
            </p>
          </div>
          <label className="cursor-pointer">
            <input
              type="file"
              accept=".json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) processFile(file);
              }}
              className="hidden"
            />
            <div className="px-6 py-2.5 bg-primary text-primary-foreground rounded-lg font-medium text-sm hover:bg-primary/90 transition-colors">
              Wybierz plik JSON
            </div>
          </label>
          {error && (
            <div className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="h-4 w-4" />
              {error}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
