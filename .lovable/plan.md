

# KB Publish Pack v1 -- Implementation Plan

## Summary

Seed 75+ knowledge articles into the existing KB system as published, searchable content. This requires expanding the category/topic taxonomy, creating a backend edge function for admin one-click seeding, adding an admin UI button in System Settings, and ensuring the existing KB frontend renders them immediately.

The existing `knowledge_articles` table schema, KB OS frontend (Phase 3), and edge functions are already deployed and working. No structural database changes are needed -- only data insertion and a new edge function + admin UI.

---

## Current State

**What exists:**
- 5 categories: Service Calls, Sales & Referrals, Technical Support, Customer Management, Policies & Guidelines
- 15 topics (3 per category)
- 3 legacy articles (no article_number, no topic_id assigned, already published)
- Full KB OS frontend with Category sidebar, 4 view modes, Smart Search, AI Copilot
- `knowledge_articles` table with all needed columns: article_number, title, content, summary, topic_id, is_published, visibility, tags

**What's missing:**
- 4 new categories needed for the article pack
- ~12 new topics needed
- 75 articles to insert with content, article numbers, and topic assignments
- Admin UI to trigger the seed operation
- Edge function to perform the upsert

---

## Step 1: Expand Category and Topic Taxonomy

Add 4 new categories and remap existing ones to match the article pack structure:

| New Category | Slug | Maps To |
|---|---|---|
| First Call & Onboarding | first-call-onboarding | NEW (articles 1101-1107, 1201-1203) |
| Class Consumption & Warnings | class-consumption | NEW (articles 1301-1802) |
| Soft Skills & CX | soft-skills-cx | NEW (articles 3101-3402) |
| Adults Business English | adults-business-english | NEW (articles 014-019) |

Existing categories are reused:
- Service Calls -> Call Handling & SOP articles (1001-2003)
- Customer Management -> Customer Retention & Escalation articles (3001-3004)
- Sales & Referrals -> Fixed Schedule & Referral Program articles (1901-2601)
- Technical Support -> Testing & Technical Troubleshooting articles (2801-3003)

New topics per category:
- **Service Calls**: "SOP Calls" (new), keep existing "Call Handling"
- **Customer Management**: keep existing "Retention"
- **First Call & Onboarding**: "Introduction & Setup", "Scheduling & Activation", "Follow-up & Coordination"
- **Class Consumption & Warnings**: "Consumption Monitoring", "Low Consumption", "High Consumption", "Warnings & Policies"
- **Sales & Referrals**: "Fixed Schedule", "Referral Strategy", "Referral Validation", keep existing topics
- **Soft Skills & CX**: "Empathy & CARE", "Ownership & Proactivity", "Call Flow & Transitions", "Concern Handling"
- **Technical Support**: "Oral Tests", "App Troubleshooting", "Time Zone Issues"
- **Adults Business English**: "Product Knowledge", "Course Framework"

---

## Step 2: Create `seed-kb-articles` Edge Function

A new edge function that:

1. Accepts a POST request from an authenticated admin user
2. Verifies the caller has the `admin` role (via service role key lookup)
3. Inserts/upserts categories, topics, and articles in sequence
4. Uses `article_number` as the unique key for upsert logic -- if an article with that number exists, update its content; if not, insert it
5. Sets `is_published = true` and `visibility = 'all'` for all articles
6. Returns counts: categories created, topics created, articles inserted, articles updated
7. Fires embedding generation for each new article (fire-and-forget calls to `kb-generate-embeddings`)

The function will contain the full article pack data (75 articles) as a hardcoded array within the function. Each article includes:
- `article_number` (e.g., "KB-1001")
- `title`
- `content` (short operational content -- 2-5 paragraphs per article)
- `summary` (TL;DR one-liner)
- `tags` (array of relevant keywords)
- `category_slug` and `topic_slug` (for mapping to parent records)
- `difficulty_level` (beginner/intermediate/advanced)

---

## Step 3: Admin UI -- "Seed KB Articles" Button

Add a "Knowledge Base Management" card to the System Settings page (visible only to admin role) with:

- "Seed KB Pack v1" button with a confirmation dialog
- On click: calls the `seed-kb-articles` edge function
- Shows a progress/loading state during execution
- Displays results toast: "Seeded X articles (Y new, Z updated) across N categories"
- A secondary "View Knowledge Base" link button to navigate to /knowledge-base after seeding

---

## Step 4: Ensure KB Frontend Renders New Articles

The existing QuickAnswerView already queries `knowledge_articles` filtered by `is_published = true` and ordered by `article_number`. The KBCategorySidebar fetches from `kb_categories` and `kb_topics`. Both will automatically pick up the new data after seeding.

Minor adjustments needed:
- Increase the article fetch limit from 50 to 200 in QuickAnswerView (to show all 75+ articles)
- Ensure category sidebar shows article counts correctly for new categories

---

## File Changes

| File | Action | Description |
|---|---|---|
| `supabase/functions/seed-kb-articles/index.ts` | CREATE | Edge function with full article pack data + upsert logic |
| `supabase/config.toml` | MODIFY | Add `[functions.seed-kb-articles]` entry |
| `src/pages/SystemSettings.tsx` | MODIFY | Add KB Management card with seed button (admin only) |
| `src/components/knowledge-base/QuickAnswerView.tsx` | MODIFY | Increase fetch limit from 50 to 200 |

---

## Article Content Strategy

Each of the 75 articles will have:
- A concise title matching the user's spec (e.g., "SOP Calls: Customer Contact Attempt Protocol")
- A TL;DR summary (1-2 sentences)
- Operational content (2-5 paragraphs covering the key procedures, rules, or framework)
- Tags for searchability (e.g., ["sop", "call", "contact", "protocol"])
- Difficulty level (mostly "beginner" for SOPs, "intermediate" for frameworks, "advanced" for strategy)

Content will be practical and aligned with 51Talk KSA operations -- covering call handling SOPs, customer retention workflows, referral program mechanics, class consumption rules, soft skills frameworks (CARE), technical troubleshooting scripts, and adults business English product knowledge.

---

## Technical Notes

- The `created_by` field on `knowledge_articles` requires a valid user UUID. The edge function will use the authenticated admin's user ID as the creator.
- Article numbers use the format "KB-XXXX" (e.g., "KB-1001", "KB-014") to match the user's numbering scheme.
- The existing RLS policy "Authenticated users can view published articles" ensures all logged-in users can see the seeded articles.
- The "Trainers and Admins can manage articles" policy ensures only admin/trainer roles can trigger the seed operation.
- Embedding generation is triggered asynchronously after seeding -- articles are immediately searchable by keyword, and semantic search becomes available as embeddings complete.

