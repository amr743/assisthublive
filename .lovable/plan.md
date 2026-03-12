

# Plan: Upgrade AI Presentation Generator to Full PPTX with Data Quotes

## What Changes

### 1. Edge Function Enhancement (`supabase/functions/generate-powerpoint-review/index.ts`)

**Fetch call audit quotes**: Query `call_audits` table for recent audits with `ai_analysis` JSON (which contains `summary`, `strengths`, `improvements`, quotes). Extract notable quotes, scores, and coaching insights to feed into the AI prompt.

**Richer AI prompt**: Update `LEAN_SIX_SIGMA_SYSTEM_PROMPT` and `buildAnalysisPrompt` to instruct the AI to include verbatim data quotes from monitored calls, and to output structured JSON slides with layout hints (colors, chart data, quote blocks).

**Structured slide output**: Request AI to return JSON-formatted slides with fields like `type` (title/metrics/analysis/quotes/chart/action/closing), `layout` (full/two-column/grid), `backgroundColor`, `accentColor`, `items[]` (each with content type: text/metric/quote/chart).

### 2. Client-Side PPTX Generation (`src/components/dashboard/ExportReportsPanel.tsx`)

**Add `pptxgenjs` dependency** — a well-maintained, browser-based PowerPoint generation library (~200KB). No server-side changes needed for file creation.

**Replace `buildPresentationHTML`** with `buildPPTX(slides, analysisType, metrics)` that uses PptxGenJS to create professional slides:

- **Title slide**: Dark gradient background, company name, analysis type, date
- **Metrics overview**: Grid of KPI cards with values, targets, color-coded status
- **Analysis slides**: Two-column layouts, bullet points with icons
- **Quote slides**: Styled quote blocks from actual monitored calls with agent name and score
- **Chart slides**: Bar/pie charts using PptxGenJS native chart support (agent rankings, KPI distribution)
- **Action plan**: Table layout with owners, timelines, priorities
- **Closing slide**: Next steps with branded footer

**Auto-download as `.pptx`** instead of `.html`.

### 3. Design System for Slides

Color palette based on 51Talk branding:
- Primary: `#1a365d` (dark navy)
- Accent: `#3182ce` (blue)  
- Success: `#38a169`, Warning: `#d69e2e`, Danger: `#e53e3e`
- Consistent fonts: titles 28pt bold, body 16pt, quotes 14pt italic

## Files Modified

- `package.json` — add `pptxgenjs` dependency
- `src/components/dashboard/ExportReportsPanel.tsx` — replace HTML builder with PptxGenJS builder, handle structured slides
- `supabase/functions/generate-powerpoint-review/index.ts` — fetch call audit data/quotes, enhanced AI prompt for structured JSON output, richer slide parsing

