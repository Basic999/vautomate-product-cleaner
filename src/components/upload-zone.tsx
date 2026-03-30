"use client";

import { useCallback, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Upload, FileJson, AlertCircle } from "lucide-react";

interface UploadZoneProps {
  onFileLoaded: (data: Record<string, unknown>[], fileName: string) => void;
}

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
    <Card
      className={`border-dashed border-2 transition-all duration-200 ${
        isDragging
          ? "border-primary bg-primary/5 scale-[1.01]"
          : "border-border/60 hover:border-primary/40"
      }`}
    >
      <CardContent
        className="flex flex-col items-center justify-center py-16 gap-5"
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
      >
        <div
          className={`h-16 w-16 rounded-2xl flex items-center justify-center transition-colors ${
            isDragging ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
          }`}
        >
          {isDragging ? <FileJson className="h-8 w-8" /> : <Upload className="h-8 w-8" />}
        </div>
        <div className="text-center space-y-1.5">
          <h2 className="text-xl font-semibold">
            {isDragging ? "Upuść plik tutaj" : "Wgraj eksport produktów"}
          </h2>
          <p className="text-sm text-muted-foreground max-w-md">
            Przeciągnij plik JSON lub kliknij aby wybrać. System automatycznie wykryje schemat,
            wyczyści dane i wygeneruje tytuły Allegro.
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
  );
}
