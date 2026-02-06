

# Phase 3: Knowledge Base OS Frontend

## Summary

Rewrite the Knowledge Base page from a flat article list into a full "KB Operating System" with hierarchical navigation (Category > Topic > Article), four view modes (Quick Answer, Workflow, Learning, Analytics), smart search powered by the `kb-smart-search` edge function, and an AI Copilot panel powered by `kb-copilot-answer`. This phase requires no database changes -- all tables and edge functions are already deployed from Phases 1-2.

---

## Current State

- `KnowledgeBase.tsx`: Flat page with hardcoded CATEGORIES array, local keyword search, create dialog, NotionSearchModal, DataverseImportModal
- Database: `kb_categories` and `kb_topics` tables exist but are empty. 3 articles exist without topics/categories assigned
- Edge functions deployed: `kb-smart-search`, `kb-copilot-answer`, `kb-generate-embeddings`
- No frontend currently calls these edge functions

## What Gets Built

### 1. Seed Initial Categories and Topics (Database Migration)

Insert starter data into `kb_categories` and `kb_topics` so the UI has content to render immediately:

**Categories:**
| # | Name | Slug | Icon |
|---|------|------|------|
| 1 | Service Calls | service-calls | phone icon |
| 2 | Sales & Referrals | sales | dollar icon |
| 3 | Technical Support | technical | wrench icon |
| 4 | Customer Management | customer-management | user icon |
| 5 | Policies & Guidelines | policies | clipboard icon |

**Topics (2-3 per category):**
- Service Calls: Call Handling, Scheduling, Follow-ups
- Sales & Referrals: Referral Program, Promotions, Lead Management
- Technical Support: App Issues, Connection Problems, Account Access
- Customer Management: Profile Updates, Complaints, Retention
- Policies & Guidelines: Company Policies, Quality Standards, SOP

### 2. Rewrite `KnowledgeBase.tsx` Page

Replace the entire page with a new layout:

```
+------------------------------------------+
| Header: KB title + View Mode Tabs + New  |
+------+-----------------------------------+
| Left |  Smart Search Bar                 |
| Cat  |  [Copilot Toggle Button]          |
| Tree |                                   |
|      |  Main Content Area                |
|      |  (changes by view mode)           |
|      |                                   |
|      |  [Copilot Panel - slide-in right] |
+------+-----------------------------------+
```

**State management:**
- `viewMode`: 'quick-answer' | 'workflow' | 'learning' | 'analytics'
- `selectedCategoryId`: string | null
- `selectedTopicId`: string | null
- `selectedArticle`: full article object | null
- `searchQuery` + `searchResults`: for smart search
- `copilotOpen`: boolean

### 3. New Components (~12 files)

**Navigation & Layout:**
- `KBCategorySidebar.tsx` -- Collapsible category/topic tree using Collapsible component. Fetches from `kb_categories` + `kb_topics`. Shows article counts per topic.
- `KBViewModeSelector.tsx` -- Tab bar with 4 modes. Analytics mode only visible to admin/quality/blm/lnd_management roles.
- `KBSmartSearchBar.tsx` -- Search input that calls `kb-smart-search` edge function with debounce. Shows loading spinner and result count.

**Quick Answer Mode:**
- `QuickAnswerView.tsx` -- Default view. Shows search results or all articles for selected category/topic. Each result is an `ArticleQuickCard`.
- `ArticleQuickCard.tsx` -- Compact card: article number badge, title, summary (TL;DR), category badge, "View Scripts" and "View Workflow" action buttons. Clicking expands to full article detail.

**Workflow Mode:**
- `WorkflowView.tsx` -- Shows articles filtered to those with workflows. Displays step cards when an article is selected.
- `WorkflowStepCard.tsx` -- Individual step: step number, title, description, SLA badge (if set), escalation rule (if set), required fields checklist.

**Learning Mode:**
- `LearningModuleView.tsx` -- Articles shown as learning cards, grouped by difficulty level (beginner/intermediate/advanced). Full content with practice prompts.

**Analytics Mode (Admin only):**
- `KBAnalyticsDashboard.tsx` -- Charts using Recharts: top searched queries from `kb_search_queries`, article view counts from `knowledge_articles.view_count`, copilot usage from `kb_usage_events`, "no-result" queries panel.

**AI Copilot:**
- `KBCopilotPanel.tsx` -- Slide-in right panel with chat interface. Calls `kb-copilot-answer` edge function. Shows structured response: answer text with [KB-xxx] citations rendered as clickable badges, next actions list, related articles.

**Article Detail:**
- `ArticleDetailView.tsx` -- Full article view with tabs: Content, Scripts (from `kb_article_scripts`), Workflow (from `kb_article_workflows`), Assets (from `kb_article_assets`), KPIs (from `kb_article_kpis`). Includes TTS button, back navigation.

### 4. Article Management Dialog Update

Update the existing create article dialog to:
- Select a Topic (from `kb_topics`) instead of hardcoded category
- Add summary field (TL;DR)
- Add difficulty level selector
- Add visibility selector (all/management/admin)
- Trigger embedding generation after create

### 5. Keep Existing Integrations

- `NotionSearchModal` -- kept in header actions
- `DataverseImportModal` -- kept in header actions (admin/trainer only)
- `TextToSpeechButton` -- used in article detail view

### 6. View Mode Access by Role

| Mode | Allowed Roles |
|------|--------------|
| Quick Answer | All authenticated users |
| Workflow | All authenticated users |
| Learning | All authenticated users |
| Analytics | admin, quality, business_line_manager, lnd_management |

---

## File Changes

| File | Action | Description |
|------|--------|-------------|
| Database migration | CREATE | Seed kb_categories (5 rows) + kb_topics (~15 rows) |
| `src/pages/KnowledgeBase.tsx` | REWRITE | Full KB OS page with view modes, sidebar, copilot |
| `src/components/knowledge-base/KBCategorySidebar.tsx` | CREATE | Category/Topic tree navigation |
| `src/components/knowledge-base/KBViewModeSelector.tsx` | CREATE | View mode tab bar |
| `src/components/knowledge-base/KBSmartSearchBar.tsx` | CREATE | Smart search calling edge function |
| `src/components/knowledge-base/QuickAnswerView.tsx` | CREATE | Default quick answer mode |
| `src/components/knowledge-base/ArticleQuickCard.tsx` | CREATE | Compact article card |
| `src/components/knowledge-base/WorkflowView.tsx` | CREATE | Workflow mode with step cards |
| `src/components/knowledge-base/WorkflowStepCard.tsx` | CREATE | Individual workflow step |
| `src/components/knowledge-base/LearningModuleView.tsx` | CREATE | Learning mode |
| `src/components/knowledge-base/KBAnalyticsDashboard.tsx` | CREATE | Analytics dashboard |
| `src/components/knowledge-base/KBCopilotPanel.tsx` | CREATE | AI Copilot slide-in panel |
| `src/components/knowledge-base/ArticleDetailView.tsx` | CREATE | Full article view with tabs |

**Total: 1 migration + 1 page rewrite + 11 new components**

---

## Technical Details

### Data Fetching Strategy

- Categories + topics: fetched once on mount via Supabase client, cached in state
- Articles: fetched per-topic or all, with client-side filtering for quick responsiveness
- Smart search: debounced calls to `kb-smart-search` edge function (300ms delay)
- Copilot: calls `kb-copilot-answer` edge function on user submit, maintains conversation history in state
- Analytics: fetches from `kb_usage_events`, `kb_search_queries`, and `knowledge_articles.view_count`
- View count increment: fires a lightweight update when article is viewed (`view_count + 1`)

### Copilot Response Rendering

The `kb-copilot-answer` function returns structured JSON:
```json
{
  "answer": "Text with [KB-001] inline citations...",
  "cited_articles": [{"article_number": "KB-001", "title": "..."}],
  "next_actions": [{"type": "script", "label": "...", "detail": "..."}],
  "related_articles": [{"article_number": "KB-002", "title": "..."}],
  "confidence": "high"
}
```

Citations like `[KB-001]` in the answer text will be parsed and rendered as clickable Badge components that navigate to the article detail view.

### Role-Based View Filtering

Uses the existing `useAuth()` hook to get the user's role. The Analytics tab is conditionally shown only for admin, quality, business_line_manager, and lnd_management roles. Article visibility filtering (all/management/admin) is applied server-side via the edge function, with a client-side fallback.

### Embedding Generation

When an admin/trainer creates a new article, the frontend will call the `kb-generate-embeddings` edge function with the new article's ID after successful insert. This is a fire-and-forget call -- the article is immediately available for keyword search while the embedding generates asynchronously.

