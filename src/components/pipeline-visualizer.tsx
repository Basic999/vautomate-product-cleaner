"use client";

import type { PipelineStep } from "@/lib/types";
import { CheckCircle2, Circle, Loader2, XCircle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface PipelineVisualizerProps {
  steps: PipelineStep[];
}

const ICON_MAP = {
  pending: <Circle className="h-5 w-5 text-muted-foreground/40" />,
  running: <Loader2 className="h-5 w-5 text-primary animate-spin" />,
  done: <CheckCircle2 className="h-5 w-5 text-emerald-500" />,
  error: <XCircle className="h-5 w-5 text-destructive" />,
};

export function PipelineVisualizer({ steps }: PipelineVisualizerProps) {
  if (steps.length === 0) return null;

  return (
    <TooltipProvider delay={200}>
      <div className="w-full py-4 px-2">
        <div className="flex items-center justify-between gap-1">
          {steps.map((step, i) => (
            <div key={i} className="flex items-center flex-1 last:flex-none">
              <Tooltip>
                <TooltipTrigger>
                  <div className="flex flex-col items-center gap-1.5 min-w-0">
                    <div
                      className={`h-10 w-10 rounded-xl flex items-center justify-center transition-all ${
                        step.status === "done"
                          ? "bg-emerald-500/10"
                          : step.status === "running"
                          ? "bg-primary/10"
                          : step.status === "error"
                          ? "bg-destructive/10"
                          : "bg-muted/50"
                      }`}
                    >
                      {ICON_MAP[step.status]}
                    </div>
                    <span className="text-[10px] text-muted-foreground text-center leading-tight max-w-[110px] break-words">
                      {step.name}
                    </span>
                  </div>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p className="font-medium">{step.name}</p>
                  {step.duration_ms !== undefined && step.duration_ms > 0 && (
                    <p className="text-xs opacity-70">{step.duration_ms}ms</p>
                  )}
                </TooltipContent>
              </Tooltip>
              {i < steps.length - 1 && (
                <div
                  className={`h-0.5 flex-1 mx-1 rounded-full transition-colors ${
                    step.status === "done" ? "bg-emerald-500/30" : "bg-border"
                  }`}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </TooltipProvider>
  );
}
