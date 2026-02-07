

# KB Publish Pack v1 -- Implementation Plan

## Summary

Create a `seed-kb-articles` backend function containing all 75 knowledge articles with operational content, add an Admin UI button in System Settings to trigger seeding, and increase the article fetch limit so the KB tab renders all articles immediately after seeding.

No database schema changes are needed. The existing `kb_categories`, `kb_topics`, and `knowledge_articles` tables have all required columns. RLS policies already allow admin/trainer roles to manage all KB tables, and all authenticated users can view published articles.

---

## Current State

**Database (confirmed via live queries):**
- 5 categories exist: Service Calls, Sales & Referrals, Technical Support, Customer Management, Policies & Guidelines
- 15 topics exist (3 per category)
- 3 legacy articles exist (no article_number, no topic_id -- these are kept as-is)
- `knowledge_articles` columns include: article_number, title, content, summary, topic_id, is_published, visibility, difficulty_level, tags, embedding, created_by

**Frontend:**
- Full KB OS with Category sidebar, 4 view modes, Smart Search, AI Copilot -- all functional
- QuickAnswerView queries `is_published = true`, sorted by `article_number`, limit 50

**Missing:**
- 4 new categories + ~12 new topics for the article pack
- 75 articles with content
- Admin UI to trigger seeding
- Fetch limit needs increasing from 50 to 200

---

## Step 1: Create `seed-kb-articles` Backend Function

**File:** `supabase/functions/seed-kb-articles/index.ts`

A new function that:

1. Accepts POST from an authenticated admin user
2. Verifies admin role using the existing `_shared/auth.ts` helpers (`authenticateRequest` + `getUserRole`)
3. Creates an admin client with `SUPABASE_SERVICE_ROLE_KEY` to bypass RLS for inserts
4. Upserts 4 new categories (by slug), ~12 new topics (by slug), and 75 articles (by article_number)
5. Sets `is_published = true` and `visibility = 'all'` for all articles
6. Uses the authenticated admin's user ID as `created_by`
7. Returns counts: categories created, topics created, articles inserted/updated
8. Fires async embedding generation for new articles via `kb-generate-embeddings`

**Categories to add (4 new):**

| Name | Slug | Display Order |
|---|---|---|
| First Call & Onboarding | first-call-onboarding | 6 |
| Class Consumption & Warnings | class-consumption | 7 |
| Soft Skills & CX | soft-skills-cx | 8 |
| Adults Business English | adults-business-english | 9 |

Existing categories are reused:
- Service Calls (slug: `service-calls`) -- Call Handling & SOP articles
- Customer Management (slug: `customer-management`) -- Customer Retention & Escalation articles
- Sales & Referrals (slug: `sales`) -- Fixed Schedule & Referral Program articles
- Technical Support (slug: `technical`) -- Testing & Technical Troubleshooting articles

**New topics (~12):**

- Service Calls: "SOP Calls" (slug: `sop-calls`)
- Customer Management: (uses existing "Retention" topic)
- First Call & Onboarding: "Introduction & Setup", "Scheduling & Activation", "Follow-up & Coordination"
- Class Consumption & Warnings: "Consumption Monitoring", "Low Consumption", "High Consumption", "Warnings & Policies"
- Sales & Referrals: "Fixed Schedule", "Referral Strategy", "Referral Validation"
- Soft Skills & CX: "Empathy & CARE", "Ownership & Proactivity", "Call Flow & Transitions", "Concern Handling"
- Technical Support: "Oral Tests", "App Troubleshooting", "Time Zone Issues"
- Adults Business English: "Product Knowledge", "Course Framework"

**Article content strategy:**
Each article will have:
- `article_number`: "KB-1001", "KB-014", etc.
- `title`: Matching the spec exactly
- `summary`: 1-2 sentence TL;DR
- `content`: 2-5 paragraphs of operational content aligned with 51Talk KSA operations
- `tags`: Array of relevant keywords
- `difficulty_level`: beginner (SOPs), intermediate (frameworks), advanced (strategy)
- `category`: slug string matching the category
- `topic_slug`: used to look up the topic_id at insert time
- `is_published`: true
- `visibility`: "all"

**Upsert logic:** The function checks if an article with the same `article_number` already exists. If yes, it updates title/content/summary/tags. If no, it inserts a new row. This makes the function idempotent -- safe to run multiple times.

---

## Step 2: Register Function in Config

**File:** `supabase/config.toml` -- Add entry:

```
[functions.seed-kb-articles]
verify_jwt = false
```

(Auth is verified in-code via the shared auth module, consistent with all other functions.)

---

## Step 3: Admin UI -- "Seed KB Pack v1" Button

**File:** `src/pages/SystemSettings.tsx` -- Add a "Knowledge Base Management" card after the existing admin sections, visible only when `role === 'admin'`.

The card contains:
- A "Seed KB Pack v1" button with a Book icon
- On click: shows a confirmation dialog ("This will insert/update 75+ knowledge articles. Proceed?")
- During execution: shows loading spinner with "Seeding articles..." text
- On success: toast with "Seeded X articles (Y new, Z updated) across N categories"
- A "View Knowledge Base" link button to navigate to `/knowledge-base`
- Error handling with toast on failure

---

## Step 4: Increase Article Fetch Limit

**File:** `src/components/knowledge-base/QuickAnswerView.tsx`

Change line 43 from `.limit(50)` to `.limit(200)` so all 75+ articles are visible when browsing without a search query.

---

## File Changes Summary

| File | Action | Description |
|---|---|---|
| `supabase/functions/seed-kb-articles/index.ts` | CREATE | Backend function with 75 articles, category/topic upsert, admin auth |
| `supabase/config.toml` | MODIFY | Add `[functions.seed-kb-articles]` entry |
| `src/pages/SystemSettings.tsx` | MODIFY | Add KB Management card with seed button (admin only) |
| `src/components/knowledge-base/QuickAnswerView.tsx` | MODIFY | Change `.limit(50)` to `.limit(200)` |

---

## All 75 Articles (by Category)

**Call Handling & SOP (category: service-calls)**
- KB-1001: SOP Calls: Customer Contact Attempt Protocol
- KB-1002: SOP Calls: No Answer Follow-Up Workflow
- KB-1003: SOP Calls: Task Closure After Customer Contact
- KB-2001: Service Calls: Single Call Attempt Standard
- KB-2002: Service Calls: WhatsApp Follow-Up Standard
- KB-2003: Service Calls: Request Finalization & Documentation

**Customer Retention & Escalation (category: customer-management)**
- KB-3001: Customer Retention: Retention Attempt Workflow
- KB-3002: Customer Retention: Escalation to CC / TL
- KB-3003: Customer Retention: No Response Escalation to CS Email
- KB-3004: Customer Retention: Case Closure After Successful Retention

**First Call & Onboarding (category: first-call-onboarding)**
- KB-1101 through KB-1107: First Call SOP articles
- KB-1201 through KB-1203: Contact Failure & Objection Handling articles

**Class Consumption & Warnings (category: class-consumption)**
- KB-1301 through KB-1802: 12 articles covering consumption monitoring, low/high consumption frameworks, warnings, and policies

**Fixed Schedule & Referral Program (category: sales)**
- KB-1901 through KB-2601: 16 articles covering fixed schedules, referral program, lifecycle funnels, lead targeting, and validation

**Soft Skills & CX (category: soft-skills-cx)**
- KB-3101 through KB-3402: 9 articles covering CARE framework, empathy, ownership, call flow, and concern handling

**Testing & Technical Troubleshooting (category: technical)**
- KB-2801 through KB-3003: 8 articles covering oral tests, app troubleshooting, and time zone issues

**Adults Business English (category: adults-business-english)**
- KB-014 through KB-019: 6 articles covering KSA product positioning, CEFR mapping, course value propositions, and Saudi business context

---

## Technical Notes

- The `created_by` column is NOT NULL, so the function uses the authenticated admin's UUID
- Article numbers use "KB-XXXX" format (e.g., "KB-1001", "KB-014")
- The function uses `SUPABASE_SERVICE_ROLE_KEY` to bypass RLS for batch inserts -- consistent with the existing `seed-test-data` pattern
- Embedding generation is triggered as a background task after seeding -- articles are immediately keyword-searchable, semantic search comes online as embeddings complete
- The existing RLS policy "Authenticated users can view published articles" (`is_published = true`) ensures all logged-in users see the seeded content immediately
- The function is idempotent: running it again updates existing articles rather than creating duplicates

