

# Plan: Auto-Remove AI Tasks That Overlap IUR Slots

## Problem
When management uses the AI plan generator, the AI doesn't know about existing IUR slots. It may schedule tasks during IUR times, causing overlaps.

## Solution
Modify the `ai-generate-plan` edge function to:
1. **Fetch IUR slots** for the target user on the plan date (requires `targetUserId` + today's date)
2. **Inject blocked time windows** into the AI system prompt so the model avoids those times
3. **Post-filter** any AI-generated tasks that still overlap with IUR slot times (safety net)

### Changes

**`supabase/functions/ai-generate-plan/index.ts`**

- Add Supabase admin client creation (using `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`)
- Query `iur_slots` for `targetUserId` on today's date
- Query `iur_bookings` for booked slots to include student names
- Build a "blocked times" string like: `"BLOCKED: 10:00-10:30 (IUR Unit 5), 14:00-14:30 (IUR Unit 12)"`
- Append to system prompt: `"IMPORTANT: The following time slots are BLOCKED for IUR sessions. Do NOT schedule any tasks during these times: {blockedTimes}"`
- After AI generates tasks, filter out any whose `scheduled_time` falls within a blocked window (using 30-min default IUR duration)
- Pass `planDate` in the request body (default to today if not provided)

**`src/components/planner/AIPlannerChat.tsx`**

- Include today's date as `planDate` in the request body sent to `ai-generate-plan`

### Files Modified
- `supabase/functions/ai-generate-plan/index.ts` — fetch IUR slots, inject into prompt, post-filter
- `src/components/planner/AIPlannerChat.tsx` — pass `planDate` in request

