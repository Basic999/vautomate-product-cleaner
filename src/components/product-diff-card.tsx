"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Pencil } from "lucide-react";
import type { ApiProduct } from "@/lib/types";

interface ProductDiffCardProps {
  raw: Record<string, unknown>;
  product: ApiProduct;
  onUpdate?: (field: keyof ApiProduct, value: string) => void;
}

function DiffRow({
  label,
  before,
  after,
  editable = false,
  onSave,
}: {
  label: string;
  before: string;
  after: string;
  editable?: boolean;
  onSave?: (val: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(after);
  const changed = before !== after;

  return (
    <div className="grid grid-cols-[80px_1fr_1fr] gap-3 items-start text-sm">
      <span className="text-xs text-muted-foreground pt-0.5">{label}</span>
      <span
        className={`font-mono text-xs break-words ${
          changed ? "line-through text-muted-foreground/40" : "text-muted-foreground"
        }`}
      >
        {before || "—"}
      </span>
      {editable && onSave ? (
        editing ? (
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
                setDraft(after);
                setEditing(false);
              }
            }}
            className="font-mono text-xs w-full bg-muted/60 border border-border rounded px-1.5 py-0.5 outline-none focus:ring-1 focus:ring-primary"
          />
        ) : (
          <span
            className={`group font-mono text-xs break-words cursor-pointer rounded px-1 -mx-1 hover:bg-muted/60 transition-colors flex items-center gap-1 ${
              changed ? "text-emerald-500 font-medium" : "text-muted-foreground"
            }`}
            onClick={() => {
              setDraft(after);
              setEditing(true);
            }}
          >
            {after || "—"}
            <Pencil className="h-2.5 w-2.5 text-muted-foreground/0 group-hover:text-muted-foreground/60 shrink-0 transition-opacity" />
          </span>
        )
      ) : (
        <span
          className={`font-mono text-xs break-words ${
            changed ? "text-emerald-500 font-medium" : "text-muted-foreground"
          }`}
        >
          {after || "—"}
        </span>
      )}
    </div>
  );
}

function QualityBadge({ score }: { score: number }) {
  const color =
    score >= 80
      ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20"
      : score >= 50
      ? "bg-amber-500/10 text-amber-500 border-amber-500/20"
      : "bg-destructive/10 text-destructive border-destructive/20";

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold border ${color}`}>
      {score}/100
    </span>
  );
}

export function ProductDiffCard({ raw, product, onUpdate }: ProductDiffCardProps) {
  const rawName = String(Object.values(raw).find((v) => typeof v === "string" && String(v).length > 10) || "");
  const rawPrice = String(
    Object.entries(raw).find(([k]) => /cena|price/i.test(k))?.[1] || ""
  );
  const rawStock = String(
    Object.entries(raw).find(([k]) => /stan|stock|qty/i.test(k))?.[1] || ""
  );
  const rawEan = String(
    Object.entries(raw).find(([k]) => /ean|barcode|gtin/i.test(k))?.[1] || ""
  );

  return (
    <Card>
      <CardHeader className="pb-2 flex-row items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="font-mono text-xs text-muted-foreground">{product.sku}</span>
          {product.allegro_title && (
            <p className="text-sm font-semibold truncate">{product.allegro_title}</p>
          )}
        </div>
        <QualityBadge score={product.quality_score?.total ?? 0} />
      </CardHeader>
      <CardContent className="space-y-2.5">
        <DiffRow label="Nazwa" before={rawName} after={product.original_name} />
        <DiffRow label="Cena" before={rawPrice} after={product.price_formatted} />
        <DiffRow
          label="Kolor"
          before="—"
          after={product.color}
          editable={!!onUpdate}
          onSave={(v) => onUpdate?.("color", v)}
        />
        <DiffRow
          label="Wymiary"
          before="—"
          after={product.dimensions}
          editable={!!onUpdate}
          onSave={(v) => onUpdate?.("dimensions", v)}
        />
        <DiffRow label="Stan" before={rawStock} after={product.stock !== null ? String(product.stock) : "Brak danych"} />
        <DiffRow
          label="EAN"
          before={rawEan}
          after={product.ean || "Brak"}
          editable={!!onUpdate}
          onSave={(v) => onUpdate?.("ean", v)}
        />

        {product.clean_description && (
          <div>
            <span className="text-xs text-muted-foreground block mb-1">Oczyszczony opis</span>
            <p className="text-xs bg-muted/50 rounded-md p-2 leading-relaxed">
              {product.clean_description}
            </p>
          </div>
        )}

        {product.warnings.length > 0 && (
          <div className="flex gap-1 flex-wrap pt-1">
            {product.warnings.map((w, i) => (
              <Badge key={i} variant="outline" className="text-amber-500 border-amber-500/30 text-[10px]">
                {w}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
