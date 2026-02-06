

# Knowledge Base OS + Smart Search + AI Copilot + Updated QA Scorecard

## Overview

This plan transforms the existing flat Knowledge Base page and QA Monitor tab into a full-featured "Operating System" with hierarchical content (Category > Topic > Article), four view modes, pgvector-powered semantic search, an AI Copilot with RAG (Retrieval-Augmented Generation), an updated weighted QA Scorecard (40/30/20/10), and deep KB-to-QA linking for coaching recommendations.

The existing 13-role RBAC system is retained. No new auth roles are added.

---

## What Already Exists (No Rebuild Needed)

- `knowledge_articles` table with title, content, category, article_number, tags, is_published
- `quality_attributes` table (currently empty -- needs seeding)
- Monitor page with 4 tabs: Call Upload, Remark Audit, Quality Scorecard, Coaching Ticket
- Scorecard components: `ScorecardCategory`, `ScorecardItem`, `WeightedScoreDisplay`
- 51Talk Assist AI Copilot with structured responses (already cites KB articles)
- `analyze-call-quality` edge function with full v2.2 scoring rules
- `DataverseImportModal` for CSV bulk imports
- All existing RLS, role hierarchy, and action permissions

---

## Phase 1: Database Schema Changes

### 1A. Enable pgvector Extension

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

### 1B. New Tables

**kb_categories** -- Top-level groupings
- id (uuid, PK)
- name (text, unique)
- slug (text, unique)
- icon (text) -- emoji or icon name
- description (text)
- display_order (integer)
- is_active (boolean, default true)
- created_at, updated_at

**kb_topics** -- Sub-groupings within categories
- id (uuid, PK)
- category_id (uuid, FK -> kb_categories)
- name (text)
- slug (text)
- description (text)
- display_order (integer)
- is_active (boolean, default true)
- created_at, updated_at

### 1C. Expand knowledge_articles Table

Add new columns to the existing table:
- topic_id (uuid, FK -> kb_topics, nullable for migration)
- summary (text) -- TL;DR for Quick Answer mode
- difficulty_level (text) -- beginner, intermediate, advanced
- visibility (text, default 'all') -- all, management, admin
- view_count (integer, default 0)
- embedding (vector(768)) -- for semantic search

### 1D. New Supporting Tables

**kb_article_scripts** -- Scripts per article per channel
- id (uuid, PK)
- article_id (uuid, FK -> knowledge_articles)
- channel (text) -- call, chat, whatsapp, email, in_app
- script_text (text)
- language (text, default 'en')
- display_order (integer)
- created_at

**kb_article_workflows** -- SOP steps per article
- id (uuid, PK)
- article_id (uuid, FK -> knowledge_articles)
- step_number (integer)
- title (text)
- description (text)
- sla_minutes (integer, nullable)
- escalation_rule (text, nullable)
- required_fields (jsonb, default '[]')
- created_at

**kb_article_assets** -- Linked references (Miro, Figma, PDF, etc.)
- id (uuid, PK)
- article_id (uuid, FK -> knowledge_articles)
- asset_type (text) -- miro, figma, pdf, pptx, link
- title (text)
- url (text)
- created_at

**kb_article_kpis** -- Performance indicators per article
- id (uuid, PK)
- article_id (uuid, FK -> knowledge_articles)
- kpi_name (text)
- target_value (text)
- measurement_method (text)
- created_at

**kb_intents** -- Intent taxonomy
- id (uuid, PK)
- intent_name (text, unique)
- description (text)
- parent_intent_id (uuid, nullable, self-referencing FK)
- is_active (boolean, default true)
- created_at

**kb_intent_article_map** -- Maps intents to articles
- id (uuid, PK)
- intent_id (uuid, FK -> kb_intents)
- article_id (uuid, FK -> knowledge_articles)
- relevance_score (numeric, default 1.0)
- created_at

**kb_article_graph** -- Copilot training graph (prereq, related, next_action)
- id (uuid, PK)
- source_article_id (uuid, FK -> knowledge_articles)
- target_article_id (uuid, FK -> knowledge_articles)
- edge_type (text) -- prereq, related, next_action, see_also
- created_at

**kb_usage_events** -- Analytics logging
- id (uuid, PK)
- user_id (uuid)
- event_type (text) -- search, view, copilot_query, copilot_cite
- article_id (uuid, nullable)
- query_text (text, nullable)
- results_count (integer, nullable)
- had_results (boolean, nullable)
- metadata (jsonb, default '{}')
- created_at

**kb_search_queries** -- Failed/unmatched search tracking
- id (uuid, PK)
- user_id (uuid)
- query_text (text)
- intent_detected (text, nullable)
- results_count (integer, default 0)
- created_at

### 1E. Update quality_attributes Table

Add column:
- kb_article_id (uuid, nullable, FK -> knowledge_articles) -- links QA weak areas to recommended KB articles

### 1F. Seed quality_attributes with Updated Weights (40/30/20/10)

Populate the `quality_attributes` table with the new sub-attributes:

**Soft Skills (40% weight):**
1. Empathy and Emotional Validation (weight: 10)
2. Communication Clarity and Structure (weight: 8)
3. Active Listening and Personalization (weight: 8)
4. Confidence and Professional Tone (weight: 6)
5. Solution Framing and Ownership Language (weight: 8)

**Process Compliance (30% weight):**
1. Process Flow Adherence (weight: 8)
2. Product Knowledge Accuracy (weight: 8)
3. Ownership and Next Step Control (weight: 6)
4. SLA / Service Level Execution (weight: 4)
5. In-Interaction Documentation Behavior (weight: 4)

**Customer Engagement Growth (20% weight):**
1. Referral Process Execution (weight: 6)
2. App Guidance and Feature Education (weight: 6)
3. Technical Troubleshooting Confidence (weight: 4)
4. Proactive Value Delivery (weight: 4)

**Forms Audit (10% weight):**
1. Remark Quality and Completeness (weight: 5)
2. System Documentation Accuracy (weight: 5)

### 1G. Database Function: Semantic Search

```sql
CREATE FUNCTION kb_semantic_search(
  query_embedding vector(768),
  match_threshold float DEFAULT 0.7,
  match_count int DEFAULT 10,
  filter_category text DEFAULT NULL,
  filter_visibility text DEFAULT 'all'
) RETURNS TABLE(...)
```

### 1H. RLS Policies

All new KB tables:
- Authenticated users can read (filtered by visibility column where applicable)
- Admin + Trainer roles can INSERT/UPDATE/DELETE
- Usage events: users can insert their own, management can view all
- Search queries: same as usage events

---

## Phase 2: Edge Functions

### 2A. `kb-generate-embeddings` (New)

- Accepts an article_id
- Reads article content from the database
- Calls Lovable AI gateway (Gemini) to generate a 768-dimension embedding
- Stores the embedding in the `knowledge_articles.embedding` column
- Triggered when articles are created or updated

### 2B. `kb-smart-search` (New)

Pipeline:
1. Receive search query from user
2. Generate query embedding via Lovable AI
3. Run keyword search (Postgres full-text) + vector similarity search in parallel
4. Blend and rerank results
5. Apply RBAC visibility filter based on user role
6. Log search query to `kb_search_queries`
7. Return top N results with scores

### 2C. `kb-copilot-answer` (New)

RAG Pipeline:
1. Receive user question
2. Call `kb-smart-search` internally to find top 3-5 relevant articles
3. Compose a prompt with article contents as context
4. Call Lovable AI to generate an answer with:
   - Citations (KB article numbers)
   - Next action (script/workflow/escalation)
   - Related articles from the graph
5. Log copilot usage to `kb_usage_events`
6. Return structured response

### 2D. Update `analyze-call-quality` Edge Function

- Update the weighted scoring prompt to use new weights (40/30/20/10)
- Add the new sub-attributes to the analysis output
- Include `kb_article_recommendations` field in output linking weak areas to KB articles

### 2E. Update `fiftyone-talk-assist` Edge Function

- Integrate with the KB semantic search to pull real articles into the system prompt context
- Replace static KB references with actual database content via RAG
- Add citation tracking to `kb_usage_events`

---

## Phase 3: Frontend - Knowledge Base OS

### 3A. Refactor `KnowledgeBase.tsx` Page

Replace the current flat article list with a full KB Operating System:

**Layout:**
- Left sidebar: Category tree with Topic sub-navigation
- Top bar: View mode selector (Quick Answer | Workflow | Learning | Analytics)
- Main area: Content based on selected mode
- Search bar: Smart search with intent detection

### 3B. New Components

**KB Navigation:**
- `KBCategorySidebar` -- Category/Topic tree navigation
- `KBViewModeSelector` -- Toggle between 4 view modes
- `KBSmartSearchBar` -- Search with autocomplete, intent chips

**Quick Answer Mode (Default for agents):**
- `QuickAnswerView` -- Search bar, top answers with TL;DR, action buttons, scripts
- `ArticleQuickCard` -- Compact card showing summary, relevant script, action button

**Workflow Mode:**
- `WorkflowView` -- Step-by-step SOP cards
- `WorkflowStepCard` -- Individual step with required fields, SLA badge
- `EscalationButton` -- Inline escalation trigger

**Learning Mode:**
- `LearningModuleView` -- Structured reading with modules
- `ArticleLearningCard` -- Full content with examples, practice prompts

**Analytics Mode (Admin/Quality only):**
- `KBAnalyticsDashboard` -- Top intents, article usage heatmap, deflection rate
- `SearchGapsPanel` -- Queries with no results, trending searches
- `ArticleUsageChart` -- Views over time, copilot citation frequency

**Article Management:**
- `ArticleEditorDialog` -- Enhanced editor with Scripts, Workflows, Assets, KPIs tabs
- `IntentManager` -- Admin tool to manage intent taxonomy
- `ArticleGraphEditor` -- Visual editor for prereq/related/next_action links

**AI Copilot Integration:**
- `KBCopilotPanel` -- Inline copilot that answers from KB with citations
- `CopilotAnswer` -- Structured answer with cited article badges, next action workflow

### 3C. View Mode Access by Role

| Mode | Roles |
|------|-------|
| Quick Answer | All authenticated users |
| Workflow | All authenticated users |
| Learning | All authenticated users (primary for trainees) |
| Analytics | Admin, Quality, BLM, L&D Management |

---

## Phase 4: Frontend - Updated QA Scorecard

### 4A. Update `QualityScorecardTab.tsx`

- Change weight constants from `{soft_skills: 50, process_compliance: 30, forms_audit: 10, customer_engagement: 10}` to `{soft_skills: 40, process_compliance: 30, customer_engagement: 20, forms_audit: 10}`
- Update display order: Soft Skills, Process, Engagement, Forms
- Add evidence text fields per sub-attribute
- Add scoring anchors (tooltip descriptions for each score level)

### 4B. Update `ScorecardCategory.tsx`

- Show individual sub-attribute weights within each pillar
- Add evidence field per item (not just notes)
- Display related KB article link when `kb_article_id` is set

### 4C. Update `WeightedScoreDisplay.tsx`

- Reflect new 40/30/20/10 weights
- Show the updated label "Customer Engagement Growth" instead of "Customer Engagement"

### 4D. New Component: `QACoachingRecommendations`

- After scoring, show a panel of "Recommended KB Articles" based on failed attributes
- Each failed attribute links to its mapped KB article with a direct "View Script" or "View Workflow" button
- This connects the QA result to actionable learning content

---

## Phase 5: Frontend - Admin Tools

### 5A. KB Management in System Settings

Add a new "Knowledge Base" tab to System Settings (admin only):
- Intent taxonomy editor
- Article graph visualization
- Embedding generation status
- Search analytics summary

### 5B. QA Rubric Config in System Settings

Add a "QA Rubric" tab to System Settings (admin only):
- Edit quality attributes, weights, descriptions
- Map attributes to KB articles
- Preview scorecard layout

---

## File Changes Summary

| File | Action | Description |
|------|--------|-------------|
| Database migration | CREATE | 10+ new tables, pgvector extension, functions |
| `supabase/functions/kb-generate-embeddings/` | CREATE | Embedding generation edge function |
| `supabase/functions/kb-smart-search/` | CREATE | Semantic + keyword hybrid search |
| `supabase/functions/kb-copilot-answer/` | CREATE | RAG copilot answer generation |
| `supabase/functions/analyze-call-quality/` | MODIFY | Update weights to 40/30/20/10 |
| `supabase/functions/fiftyone-talk-assist/` | MODIFY | Integrate real KB context via RAG |
| `supabase/config.toml` | MODIFY | Add 3 new function entries |
| `src/pages/KnowledgeBase.tsx` | REWRITE | Full KB OS with view modes |
| `src/components/knowledge-base/` | CREATE | ~15 new components for KB OS |
| `src/components/monitor/QualityScorecardTab.tsx` | MODIFY | Update weights, add evidence fields |
| `src/components/monitor/ScorecardCategory.tsx` | MODIFY | Sub-attribute weights, KB links |
| `src/components/monitor/WeightedScoreDisplay.tsx` | MODIFY | New weight display |
| `src/components/monitor/QACoachingRecommendations.tsx` | CREATE | KB article recommendations |
| `src/pages/SystemSettings.tsx` | MODIFY | Add KB Management + QA Rubric tabs |

---

## Implementation Order

1. Database migrations (tables, pgvector, seed data, RLS)
2. Edge functions (embeddings, search, copilot)
3. KB OS frontend (page rewrite, components, view modes)
4. QA Scorecard updates (weights, sub-attributes, evidence)
5. KB-QA linking (coaching recommendations panel)
6. Admin tools (settings tabs, intent manager)
7. Update 51Talk Assist with real RAG integration

---

## Technical Notes

- pgvector embedding dimension: 768 (compatible with Gemini embeddings)
- Lovable AI gateway is used for all AI calls (embeddings, search, copilot) -- no additional API keys needed beyond existing `LOVABLE_API_KEY`
- Fallback to OpenAI via `assisthub` secret if Lovable AI is rate-limited
- All new tables follow the established RESTRICTIVE + PERMISSIVE RLS pattern
- Usage events are lightweight and non-blocking (fire-and-forget inserts)
- Article embeddings are generated asynchronously via edge function, not blocking article creation

