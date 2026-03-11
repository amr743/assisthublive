

# Plan: Fix IUR Open Slot Title Consistency

## Problem
Open IUR slots ARE already being injected as tasks in all three code paths (edge functions + frontend virtual tasks). However, the **title formats are inconsistent** across them, which causes the deduplication logic (matching by `t.title`) to fail — resulting in either duplicate tasks or missing tasks depending on the order.

| Source | Booked Title | Open Title |
|--------|-------------|------------|
| `generate-game-plan` | `IUR Class: Unit X — Student` | `IUR Slot: Unit X (Open)` |
| `publish-team-plan` | `IUR Class: Unit X` | `IUR Slot: Unit X (Open)` |
| Frontend virtual tasks | `IUR: Unit X — Student` | `IUR: Unit X — Open Slot` |

## Solution
Standardize all three sources to use the same title format, and switch deduplication from title-matching to `source_type`-based matching (more reliable).

### Changes

**1. `src/pages/Planner.tsx` — `fetchIURVirtualTasks`**
- Booked: `IUR Class: Unit {N} — {StudentName}` (match edge function format)
- Open: `IUR Slot: Unit {N} (Open)` (match edge function format)
- Change deduplication from title-based to `source_type`-based: skip virtual IUR tasks if plan already has tasks with `source_type = 'iur_booking'` or `'iur_slot'` for the same slot time

**2. `supabase/functions/generate-game-plan/index.ts`**
- Booked title: `IUR Class: Unit {N} — {StudentName}` (already close, just ensure `— StudentName` suffix)

**3. `supabase/functions/publish-team-plan/index.ts`**
- Booked title: `IUR Class: Unit {N} — {StudentName}` (add student name suffix to match)

### Files Modified
- `src/pages/Planner.tsx`
- `supabase/functions/generate-game-plan/index.ts`
- `supabase/functions/publish-team-plan/index.ts`

