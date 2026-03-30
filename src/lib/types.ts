// === Shared types for vAutomate Product Cleaner ===

export interface PipelineStep {
  name: string;
  status: "pending" | "running" | "done" | "error";
  duration_ms?: number;
}

export interface FieldMapping {
  original: string;
  mapped_to: string;
  confidence: number;
}

export interface FieldMap {
  mappings: FieldMapping[];
  unmapped: string[];
  coverage: number;
}

export interface QualityScore {
  total: number;
  has_ean: boolean;
  has_stock: boolean;
  has_description: boolean;
  has_dimensions: boolean;
  has_color: boolean;
}

export interface ApiResponse {
  success: boolean;
  error?: string;
  message?: string;
  processed_at?: string;
  processing_time_ms?: number;
  ai_fallback?: boolean;
  field_map?: FieldMap;
  pipeline_steps?: PipelineStep[];
  summary?: {
    total: number;
    with_warnings: number;
    out_of_stock: number;
    missing_ean: number;
    avg_quality: number;
  };
  products?: ApiProduct[];
}

export interface ApiProduct {
  original_name: string;
  sku: string;
  allegro_title: string;
  clean_description: string;
  dimensions: string;
  color: string;
  price: number;
  price_formatted: string;
  stock: number | null;
  ean: string;
  warnings: string[];
  has_warnings: boolean;
  quality_score: QualityScore;
}
