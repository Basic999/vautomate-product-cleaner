"use client";

import { Package, AlertTriangle, PackageX, Barcode, Sparkles } from "lucide-react";

interface StatsBarProps {
  total: number;
  withWarnings: number;
  outOfStock: number;
  missingEan: number;
  avgQuality: number;
}

export function StatsBar({ total, withWarnings, outOfStock, missingEan, avgQuality }: StatsBarProps) {
  const items = [
    { icon: Package, label: "Produkty", value: total, color: "text-foreground" },
    {
      icon: AlertTriangle,
      label: "Ostrzeżenia",
      value: withWarnings,
      color: withWarnings > 0 ? "text-amber-500" : "text-muted-foreground",
    },
    {
      icon: PackageX,
      label: "Brak stanu",
      value: outOfStock,
      color: outOfStock > 0 ? "text-amber-500" : "text-muted-foreground",
    },
    {
      icon: Barcode,
      label: "Brak EAN",
      value: missingEan,
      color: missingEan > 0 ? "text-amber-500" : "text-muted-foreground",
    },
    {
      icon: Sparkles,
      label: "Jakość",
      value: avgQuality,
      suffix: "/100",
      color:
        avgQuality >= 80
          ? "text-emerald-500"
          : avgQuality >= 50
          ? "text-amber-500"
          : "text-destructive",
    },
  ];

  return (
    <div className="flex items-center gap-6 px-4 py-3 bg-card border rounded-lg overflow-x-auto">
      {items.map((item) => (
        <div key={item.label} className="flex items-center gap-2 shrink-0">
          <item.icon className={`h-4 w-4 ${item.color}`} />
          <span className="text-xs text-muted-foreground">{item.label}</span>
          <span className={`text-sm font-bold tabular-nums ${item.color}`}>
            {item.value}
            {item.suffix && <span className="text-xs font-normal text-muted-foreground">{item.suffix}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}
