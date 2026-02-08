

# Phase 4 Remaining: Organization Hierarchy Live Data + TTS Settings Fix

Two items remain from Phase 4. Everything else (Monitor AI pipeline, Voice Analysis, Background Operations, Translations, CoachingTicket validation) is already fully implemented.

---

## 1. Fix TTS Settings in SystemSettings.tsx

**Problem:** The Speech Settings section has two bugs:
- Line 151: "Text-to-Speech Enabled" switch is bound to `settings.sound_alerts` instead of `tts_enabled`
- Line 163: "Auto-Read AI Responses" is hardcoded `checked={false}` with no onChange handler

**Fix:** Import and use `useUserSettings` hook (which already has `tts_enabled` and `auto_read_ai` fields) instead of the local `settings` state for these two toggles.

Changes to `src/pages/SystemSettings.tsx`:
- Import `useUserSettings` from `@/hooks/useUserSettings`
- Initialize the hook in the component
- Wire "TTS Enabled" to `userSettings.tts_enabled` with `updateSingleSetting('tts_enabled', checked)`
- Wire "Auto-Read" to `userSettings.auto_read_ai` with `updateSingleSetting('auto_read_ai', checked)`
- Disable "Auto-Read" when `tts_enabled` is false

---

## 2. Organization Hierarchy -- Live Database Tree (4F)

**Current state:** `OrganizationHierarchy.tsx` uses a hardcoded `defaultHierarchy` array with generic role labels. No real data from the database.

**Database structure (confirmed via queries):**
- `business_units`: 2 BUs -- "51talk Adults LOB" (Emma Zhu) and "51talk Youth LOB" (Sophie)
- `teams`: 3 teams -- "ME EGLP-Adult-01" (leader: Amr Wael), "Alpha Team", "prim Team"
- `profiles.small_team_id`: references `teams.id` for small team assignment (Alpha Team and Prim Team)
- `user_roles`: maps user_id to role
- No separate `small_teams` table exists -- small teams are just `teams` entries referenced via `profiles.small_team_id`

**Real hierarchy (from database):**
```text
51talk Adults LOB (Emma Zhu - zhujunyi, BLM)
  ME EGLP-Adult-01 (Amr Wael - EGLP-AmrWael, TL)
    prim Team
      yehia adel - EGLP-yehiaad (Senior Agent)
        Suhaila Abo EL Magd - EGLP-suhailaabuelmagd (Agent)
        Sahar Saleh - EGLP-saharsaleh (Agent)
        Mohamed Najdy - EGLP-mohammednajdy (Agent)
    Alpha Team
      Hassan Ibrahim - EGLP-Hassan01 (Senior Agent)
        Azza Solaiman - EGLP-azzasoliman (Agent)
        Iman Tawfiq - EGLP-emanelgamal (Agent)
        Eslam Mohamed - EGLP-eslammohamed (Agent)
    Independent Agents (no small team)
      Amira - EGLP-amiraabd (Agent)
      Ibrahim Magdy - EGLP-ibrahimmag (Agent)

51talk Youth LOB (Sophie - 51chenling001, BLM)
  Lynn - 51zhangmanlin001 (TL)
```

**Changes to `src/components/role-overview/OrganizationHierarchy.tsx`:**

1. Add a Tabs wrapper: "Live Hierarchy" (default) and "Template" (existing hardcoded tree)

2. In "Live Hierarchy" tab, on mount:
   - Fetch all `business_units` with their `manager_id`
   - Fetch all `profiles` with `user_roles` join to get: name, crm_name, role, team_id, small_team_id, business_unit_id, is_active
   - Fetch all `teams` with `leader_id`
   - Build the tree programmatically:
     - Level 0: Each Business Unit node
     - Level 1: Teams where profiles have matching `business_unit_id` (the "big team")
     - Level 2: Team Leader (from `teams.leader_id`)
     - Level 3: Small Teams (teams referenced via `profiles.small_team_id`)
       - Find seniors/coaches as the small team lead (senior_agent or coach role in that small team)
       - Find agents assigned to that small_team_id
     - Independent: Agents in the big team but with no small_team_id and not a TL/BLM

3. Each node displays: `Name (CRM Name)` with a role badge (using existing `roleColors`)
4. Member count badge at each level showing total descendants
5. Expandable/collapsible with existing `TreeNode` component
6. Add Skeleton loading state while fetching
7. Error fallback: show template hierarchy if query fails

**Reuses:** Existing `TreeNode` component, `roleColors` map, `HierarchyNode` interface, `expandAll`/`collapseAll` functions

---

## File Changes Summary

| File | Action | Description |
|------|--------|-------------|
| `src/pages/SystemSettings.tsx` | MODIFY | Fix TTS toggle bindings to use useUserSettings hook |
| `src/components/role-overview/OrganizationHierarchy.tsx` | MODIFY | Add tabbed Live/Template view with database-driven tree |

---

## Implementation Sequence

1. Fix TTS settings wiring in SystemSettings.tsx
2. Refactor OrganizationHierarchy.tsx with live database tree + tabbed view

