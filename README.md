# Product Cleaner

A data pipeline tool for automated cleaning and standardization of product data from any export format (BaseLinker, Allegro, CSV, custom systems). The pipeline detects schemas, cleans HTML/JSON, normalizes prices and stock, and generates SEO-optimized marketplace titles using AI.

**Live demo:** [vautomate-product-cleaner.vercel.app](https://vautomate-product-cleaner.vercel.app)

---

## Architecture

```
Browser  →  Next.js Dashboard  →  API Route (/api/process)  →  n8n Webhook (VPS)
               (React 19)          (rate limit, sanitize)           │
                                                              ┌─────┴──────┐
                                                              │ Validate   │
                                                              │ Schema     │
                                                              ├────────────┤
                                                              │ Parse &    │
                                                              │ Clean      │
                                                              ├────────────┤
                                                              │ AI Prompt  │
                                                              │ Builder    │
                                                              ├────────────┤
                                                              │ OpenAI     │
                                                              │ GPT-4.1    │
                                                              ├────────────┤
                                                              │ Build      │
                                                              │ Response   │
                                                              └─────┬──────┘
                                                              JSON Response → Browser
```

- **Frontend:** Next.js 16 + React 19 + Tailwind v4 + shadcn/ui (base-nova)
- **Backend:** Next.js API Route (proxy + security layer) → n8n webhook (data pipeline)
- **AI:** OpenAI GPT-4.1-mini (marketplace title generation)
- **Deploy:** Vercel (frontend) + self-hosted VPS (n8n)

---

## Features

| Feature | Description |
|---------|-------------|
| **Auto schema detection** | Regex-based header matching — detects name, SKU, price, description, stock, EAN from any export format |
| **Data cleaning** | HTML tag stripping with space preservation, JSON sections parsing, CDATA removal, unicode normalization, price/stock/EAN sanitization |
| **AI marketplace titles** | GPT-4.1-mini generates SEO-optimized Allegro titles (max 75 chars, professional tone) with rule-based fallback |
| **Quality scoring** | 5 criteria (EAN, stock, description, dimensions, color) x 20 pts = 0-100 score per product |
| **Inline editing** | Click any field in the results table (SKU, title, price, stock, EAN, color, dimensions) to edit in-place |
| **Reactive warnings** | Warnings appear/disappear dynamically as you edit fields — quality score recalculates in real time |
| **Before/after diff** | "Comparison" tab shows original vs. cleaned data side by side |
| **XLSX / CSV export** | Ready for marketplace import, with formula injection prevention |
| **Import history** | LocalStorage-based, last 10 imports with AI cost and token count |
| **Pipeline visualizer** | Real-time step-by-step processing status with timing data |

---

## Security

| Layer | Implementation |
|-------|---------------|
| Rate limiting | 10 requests/min per IP (in-memory) |
| Content-Type | Enforces `application/json` |
| Input sanitization | Type validation per item, prototype pollution blocking (`__proto__`, `constructor`, `prototype`) |
| Webhook URL | Validates `http://`/`https://` only — blocks `file://`, `javascript:`, `data:` |
| Response whitelist | Only known fields forwarded to client |
| Body size | Max 5 MB |
| Product limit | Max 500 products per request |
| Field length limits | SKU (50), title (200), EAN (14) chars |
| Formula injection | XLSX/CSV export prefixes dangerous values with `'` |
| CSP headers | Content-Security-Policy, X-Frame-Options: DENY, X-Content-Type-Options: nosniff, Referrer-Policy |
| Server-side proxy | n8n webhook URL hidden in env, never exposed to client |

---

## Getting Started

### Requirements

- Node.js 20+
- n8n instance (self-hosted, with Product Cleaner API v2 workflow)
- OpenAI API key (configured in n8n credentials)

### Install

```bash
git clone https://github.com/Basic999/vautomate-product-cleaner.git
cd vautomate-product-cleaner
npm install
```

### Configure

Create `.env.local`:

```env
N8N_WEBHOOK_URL=https://your-n8n-instance.com/webhook/clean-products
```

### Run

```bash
npm run dev        # Development — http://localhost:3000
npm run build      # Production build
npm run start      # Production server
```

### Deploy

```bash
vercel --prod
```

Set `N8N_WEBHOOK_URL` in Vercel → Settings → Environment Variables.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16.2, React 19.2, TypeScript 5 |
| Styling | Tailwind CSS v4, shadcn/ui (base-nova theme) |
| UI Components | Base UI, Lucide React icons |
| AI | OpenAI GPT-4.1-mini |
| Pipeline | n8n (self-hosted, webhook-based, 5-step flow) |
| Export | SheetJS (xlsx), file-saver |
| Deploy | Vercel (frontend), Debian VPS (n8n backend) |

---

## Project Structure

```
src/
├── app/
│   ├── api/process/route.ts    # API proxy — rate limiting, input sanitization, response whitelist
│   ├── page.tsx                # Main dashboard — results table, history, inline edit, export
│   └── layout.tsx              # Root layout with security headers
├── components/
│   ├── upload-zone.tsx         # Drag & drop upload with feature cards
│   ├── pipeline-visualizer.tsx # Step-by-step pipeline status visualization
│   ├── field-map-display.tsx   # Schema detection results with readable field names
│   ├── product-diff-card.tsx   # Before/after product comparison with inline editing
│   ├── stats-bar.tsx           # Summary statistics (total, warnings, out of stock, quality)
│   └── ui/                     # shadcn/ui components (badge, button, card, popover, tabs, etc.)
└── lib/
    ├── types.ts                # TypeScript interfaces (ApiProduct, ApiResponse, FieldMap, etc.)
    ├── export.ts               # XLSX/CSV export with formula injection prevention
    ├── product-cleaner.ts      # CleanProduct type definitions
    └── utils.ts                # cn() utility
```

---

## n8n Pipeline (5 nodes)

1. **Validate & Detect Schema** — regex-based field pattern matching, coverage scoring
2. **Parse & Clean Universal** — HTML/JSON/CDATA cleaning, price normalization, stock parsing, EAN validation, color extraction, dimension extraction, quality scoring
3. **Build AI Prompt** — constructs GPT-4.1-mini prompt with product data, strict ordering rules
4. **Call OpenAI** — HTTP request to chat completions API (with retry, timeout, error routing to fallback)
5. **Build Final Response** — title capitalization, AI cost extraction, summary statistics, pipeline timing
