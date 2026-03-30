"use client";

import type { FieldMap } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, Check, HelpCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";

const READABLE_NAMES: Record<string, string> = {
  name: "Nazwa",
  sku: "SKU",
  price: "Cena",
  description: "Opis",
  stock: "Stan",
  ean: "EAN",
  color: "Kolor",
  dimensions: "Wymiary",
  weight: "Waga",
  brand: "Marka",
  category: "Kategoria",
  image: "Zdjęcie",
};

interface FieldMapDisplayProps {
  fieldMap: FieldMap;
}

export function FieldMapDisplay({ fieldMap }: FieldMapDisplayProps) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold mb-1">Wykryte pola</h3>
        <p className="text-xs text-muted-foreground">
          Automatyczne mapowanie kolumn z pliku
        </p>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Pokrycie schematu</span>
          <span className="font-mono font-bold">{fieldMap.coverage}%</span>
        </div>
        <Progress value={fieldMap.coverage} className="h-1.5" />
      </div>

      <div className="space-y-2">
        {fieldMap.mappings.map((m) => (
          <div
            key={m.original}
            className="flex items-center gap-2 text-xs py-1.5 px-2 rounded-md bg-muted/50"
          >
            <code className="font-mono text-muted-foreground break-all flex-1">
              {m.original}
            </code>
            <ArrowRight className="h-3 w-3 text-muted-foreground/50 shrink-0" />
            <div className="flex items-center gap-1 shrink-0">
              <Check className="h-3 w-3 text-emerald-500" />
              <span className="font-medium">{READABLE_NAMES[m.mapped_to] || m.mapped_to}</span>
            </div>
          </div>
        ))}
      </div>

      {fieldMap.unmapped.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs text-muted-foreground flex items-center gap-1">
            <HelpCircle className="h-3 w-3" />
            Niezmapowane
          </h4>
          <div className="flex flex-wrap gap-1">
            {fieldMap.unmapped.map((field) => (
              <Badge key={field} variant="outline" className="text-[10px] font-mono">
                {field}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
