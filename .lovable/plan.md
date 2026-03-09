

# Plan: KB-Trained AI Analyst with Evidence-Based Report Format

## What Changes

### 1. KB-Aware Analysis Prompt (Edge Functions)

Both `analyze-call-quality` and `full-call-audit` edge functions will be updated to:
- Fetch all active `quality_attributes` (with category, description, weight) from the database at analysis time
- Fetch relevant `knowledge_articles` linked to those attributes via `kb_article_id` (content/summary)
- Inject the KB content and attribute definitions into the AI system prompt so the model evaluates against the actual scorecard attributes and sub-attributes, not just the hardcoded SOP rules

This makes the AI "trained" on the live KB -- when articles are updated, the analysis automatically reflects the latest guidelines.

### 2. Enhanced AI Output: Evidence Per Category

Update the AI prompt to require per-category **evidence bullet points** (the specific observations the AI used to reach each category score), matching the screenshot format. The JSON output will include:
```
category_scores.soft_skills.evidence_points: string[]
category_scores.process_compliance.evidence_points: string[]
category_scores.forms_audit.evidence_points: string[]
category_scores.customer_engagement.evidence_points: string[]
```

### 3. Redesigned Report UI (`AIAnalysisReport.tsx`)

Replace the current sequential card layout with a two-panel layout matching the screenshot:

**Left Panel: "Sentiment & Tone Audit"**
- Customer Tone (text summary)
- Agent Tone (text summary)
- Root Cause Analysis (text)

**Right Panel: "AI Conclusion Evidence"**
- Header: "Calculated Weights: 50/30/10/10"
- Four category cards, each showing:
  - Category name (bold, uppercase) + weighted score percentage (colored)
  - Bullet-point evidence items from the AI

The remaining sections (CARE sequence, NLP signals, coaching flags, etc.) stay below as existing cards.

## Files Modified

- `supabase/functions/analyze-call-quality/index.ts` -- fetch KB + attributes, inject into prompt, add evidence_points to output schema
- `supabase/functions/full-call-audit/index.ts` -- same KB injection for the quality analysis step
- `src/components/monitor/AIAnalysisReport.tsx` -- redesign top section to two-panel evidence layout matching screenshot

