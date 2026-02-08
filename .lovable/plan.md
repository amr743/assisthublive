

# Phase 4 Remaining Tasks: Chinese Language, TTS Enhancement, Org Hierarchy, Coaching Validation

These are the remaining items from Phase 4 that were not yet implemented. Three sub-phases plus one component enhancement.

---

## 4D. Full Chinese Language Expansion

**What changes:** Expand both `src/i18n/translations.ts` and `src/hooks/useTranslation.tsx` with ~200 additional translation keys to cover all page-level content.

**File: `src/i18n/translations.ts`** -- Add keys for:

Monitor page:
- `monitor.title`, `monitor.subtitle`, `monitor.callUpload`, `monitor.remarkAudit`, `monitor.qualityScorecard`, `monitor.coachingTicket`, `monitor.runFullAudit`, `monitor.transcribing`, `monitor.analyzing`, `monitor.scoring`, `monitor.generatingCoaching`, `monitor.pipelineComplete`, `monitor.uploadAudio`, `monitor.selectAgent`, `monitor.selectStudent`, `monitor.transcribe`, `monitor.analyze`, `monitor.aiMode`, `monitor.manualMode`

Customer Feedback page:
- `feedback.title`, `feedback.subtitle`, `feedback.voiceAnalysis`, `feedback.analysisQueue`, `feedback.aiReports`, `feedback.trends`, `feedback.csatScore`, `feedback.npsScore`, `feedback.avgRating`, `feedback.callsAnalyzed`, `feedback.rootCauses`, `feedback.serviceSatisfaction`, `feedback.platformSatisfaction`, `feedback.overallExperience`, `feedback.riskLevel`, `feedback.churnRisk`, `feedback.customerBehavior`, `feedback.agentAttitude`, `feedback.warmth`, `feedback.patience`, `feedback.professionalism`, `feedback.proactiveness`

Dashboard page:
- `dashboard.performanceOverview`, `dashboard.teamMetrics`, `dashboard.recentCalls`, `dashboard.totalCalls`, `dashboard.activeCalls`, `dashboard.avgHandleTime`, `dashboard.firstCallResolution`

Planner page:
- `planner.myGamePlan`, `planner.teamPlans`, `planner.calendar`, `planner.publishToTeam`, `planner.generatePlan`, `planner.aiAssist`, `planner.taskList`, `planner.addTask`, `planner.booked`, `planner.overdue`, `planner.completedTasks`

Tickets page:
- `tickets.title`, `tickets.createTicket`, `tickets.escalation`, `tickets.agentRequest`, `tickets.customerRequest`, `tickets.departmentConsultation`, `tickets.assignTo`, `tickets.submitTicket`

My Customers page:
- `customers.title`, `customers.poolStatistics`, `customers.zeroPool`, `customers.lowPool`, `customers.highPool`, `customers.studentLevel`, `customers.followUpDay`, `customers.lastContact`

Knowledge Base page:
- `kb.title`, `kb.articles`, `kb.categories`, `kb.smartSearch`, `kb.copilot`, `kb.publishArticle`, `kb.learningModules`, `kb.workflows`

Role Overview page:
- `roleOverview.title`, `roleOverview.orgHierarchy`, `roleOverview.teamManagement`, `roleOverview.credentials`, `roleOverview.smallTeams`, `roleOverview.liveHierarchy`, `roleOverview.templateHierarchy`

Settings page:
- `settings.ttsEnabled`, `settings.ttsDescription`, `settings.autoReadAI`, `settings.autoReadDescription`

General UI:
- `ui.expandAll`, `ui.collapseAll`, `ui.selectAll`, `ui.deselectAll`, `ui.noResults`, `ui.showMore`, `ui.showLess`, `ui.total`, `ui.average`, `ui.score`, `ui.report`, `ui.summary`, `ui.details`, `ui.agent`, `ui.customer`, `ui.analyzed`, `ui.pending`, `ui.validated`, `ui.notValidated`, `ui.backgroundTasks`, `ui.viewResults`, `ui.retry`

**File: `src/hooks/useTranslation.tsx`** -- Sync the same keys into the hook's internal translations dictionary so the `t()` function works consistently.

No page-level code changes are needed for this step -- the `t()` function already falls back to the key itself when no translation is found, so pages will continue to work. The keys are now available for pages that already call `t()` and for future integration.

---

## 4E. TTS Smart Speech Enhancement

**Database migration:** Add `tts_enabled` and `auto_read_ai` columns to `user_settings`:
```text
ALTER TABLE public.user_settings ADD COLUMN IF NOT EXISTS tts_enabled BOOLEAN DEFAULT TRUE;
ALTER TABLE public.user_settings ADD COLUMN IF NOT EXISTS auto_read_ai BOOLEAN DEFAULT FALSE;
```

**File: `src/hooks/useUserSettings.ts`** -- Add `tts_enabled` and `auto_read_ai` to the interface and default settings. Map them from the database row.

**File: `src/pages/SystemSettings.tsx`** -- Add TTS settings to the "AI Settings" tab (admin) or a new "Speech" section under Appearance:
- "Text-to-Speech Enabled" toggle -- When off, all TTS buttons across the app are hidden
- "Auto-read AI Responses" toggle -- When on, AI responses in 51Talk Assist, KB Copilot, and Web Rater are automatically spoken

**File: `src/components/shared/TextToSpeechButton.tsx`** -- Add a check at the top: if the user's `tts_enabled` setting is `false`, render nothing (return null). This requires importing and using `useUserSettings`.

**File: `src/components/monitor/AIAnalysisReport.tsx`** -- Add a `TextToSpeechButton` next to the summary text in the Overall Score card, allowing analysts to listen to the AI analysis summary.

**File: `src/components/feedback/VoiceAnalysisTab.tsx`** -- Add a `TextToSpeechButton` next to the AI report summary in each expanded analysis record.

---

## 4F. Organization Hierarchy -- Live Database Tree

**File: `src/components/role-overview/OrganizationHierarchy.tsx`** -- Major refactor:

1. Add a tabbed view: "Live Hierarchy" (new, default) and "Template" (existing hardcoded tree)
2. In the "Live Hierarchy" tab:
   - On mount, fetch all profiles with their roles, teams, business units, and small teams
   - Query: `profiles` joined with `user_roles`, `teams`, `business_units`, `small_teams`
   - Build the tree programmatically:
     - Level 0: Business Units (fetch from `business_units` table)
     - Level 1: Teams under each BU (from `teams` where `business_unit_id` matches)
     - Level 2: Team Leaders (profiles where `user_id = team.leader_id`)
     - Level 3: Small Teams under each team (from `small_teams`)
     - Level 4: Senior Agents / Coaches (profiles in the small team with senior/coach role)
     - Level 5: Agents under each small team (profiles where `small_team_id` matches)
     - Independent: Agents in the team but not in any small team
   - Each node displays: `Name (CRM Name) - Role Badge`
   - Member count badges at each level
   - Expandable/collapsible with the existing TreeNode component
3. Loading state with skeleton while fetching
4. Error fallback: show template hierarchy if database query fails

---

## Coaching Ticket Validation State

**File: `src/components/monitor/CoachingTicketTab.tsx`** -- Add validation workflow:

1. Add a `isValidated` state (boolean, default false)
2. When coaching data arrives from the full audit pipeline (points array is non-empty), show a yellow banner: "AI-generated coaching points require validation before submission"
3. Add a "I have reviewed and validated these coaching points" checkbox/toggle
4. The "Submit to Coaching Hub" button is disabled until `isValidated` is true
5. When validated, show a green "Validated" badge next to the coaching section header
6. If the user modifies any coaching point after validation, reset `isValidated` to false (requires re-validation)

---

## Database Migration

```text
ALTER TABLE public.user_settings ADD COLUMN IF NOT EXISTS tts_enabled BOOLEAN DEFAULT TRUE;
ALTER TABLE public.user_settings ADD COLUMN IF NOT EXISTS auto_read_ai BOOLEAN DEFAULT FALSE;
```

---

## File Changes Summary

| File | Action | Description |
|------|--------|-------------|
| `supabase/migrations/...` | CREATE | Add tts_enabled + auto_read_ai to user_settings |
| `src/i18n/translations.ts` | MODIFY | Add ~200 translation keys for EN + ZH |
| `src/hooks/useTranslation.tsx` | MODIFY | Sync same ~200 keys into hook dictionary |
| `src/hooks/useUserSettings.ts` | MODIFY | Add tts_enabled + auto_read_ai fields |
| `src/pages/SystemSettings.tsx` | MODIFY | Add TTS toggles in settings UI |
| `src/components/shared/TextToSpeechButton.tsx` | MODIFY | Check tts_enabled before rendering |
| `src/components/monitor/AIAnalysisReport.tsx` | MODIFY | Add TTS button to analysis summary |
| `src/components/feedback/VoiceAnalysisTab.tsx` | MODIFY | Add TTS button to AI reports |
| `src/components/role-overview/OrganizationHierarchy.tsx` | MODIFY | Live database tree with tabbed view |
| `src/components/monitor/CoachingTicketTab.tsx` | MODIFY | Add validation toggle before submit |

---

## Implementation Sequence

1. Database migration (add TTS columns to user_settings)
2. Expand translations in `translations.ts` and `useTranslation.tsx` (~200 keys)
3. Update `useUserSettings.ts` with new TTS fields
4. Add TTS toggles to SystemSettings and global mute logic to TextToSpeechButton
5. Add TTS buttons to AIAnalysisReport and VoiceAnalysisTab
6. Refactor OrganizationHierarchy with live database tree
7. Add validation workflow to CoachingTicketTab
