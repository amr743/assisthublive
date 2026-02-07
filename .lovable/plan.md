

# Operating Systems Integration Plan -- Backend-to-Frontend Connectivity

## Summary

This plan addresses five interconnected feature areas that need their backend logic properly connected to the frontend for the system to operate as designed. The work spans: (1) fixing live transcription to actually capture and transcribe speech, (2) enhancing AI remark generation with quality guidelines context, (3) verifying text-to-speech activation across all pages, (4) building small team management UI, and (5) adding business unit creation for admins.

---

## Current State Analysis

| Feature | Backend | Frontend | Status |
|---------|---------|----------|--------|
| Live Transcription | `transcribe-call` edge function exists | `LiveTranscription` component renders text | **Broken** -- sends 1-second webm chunks to a chat completion API that expects valid audio files |
| AI Remark Generation | `generate-call-remark` edge function exists with 5-line format | `AIRemarkGenerator` button calls it | **Partially working** -- depends on transcription; quality guidelines are hardcoded in prompt, not pulled from DB |
| Text-to-Speech | `elevenlabs-tts` edge function exists, ElevenLabs API key configured | `TextToSpeechButton` integrated in 51Talk Assist and Web Rater | **Working** -- needs verification that API key is active |
| Small Team Management | `small_team_id` column on profiles, `get_small_team_members` RPC exists | `SmallTeamView` reads data but no management UI exists | **Missing management UI** |
| Business Unit Creation | `business_units` table with RLS (admin/BLM can manage) | RoleOverview reads business units but has no create button | **Missing create UI** |

---

## Feature 1: Fix Live Transcription

### Problem
The current flow sends 1-second webm audio chunks to the `transcribe-call` edge function, which tries to pass them to Gemini as `input_audio`. This fails because:
- 1-second webm fragments are not valid standalone audio files
- The Gemini chat completion API needs a complete audio segment to transcribe
- Result: transcription returns empty or errors silently

### Solution
Replace the chunk-by-chunk approach with a **buffered transcription** model:

1. **Accumulate audio in the recorder** -- collect 10 seconds of audio before sending
2. **Convert accumulated chunks to a single valid audio blob** before base64 encoding
3. **Send the complete segment** to `transcribe-call` for transcription
4. **Append each segment's transcription** to the running transcript

### File Changes

**`src/hooks/useAudioRecorder.ts`** -- MODIFY
- Add a new callback option `onSegmentReady` that fires every 10 seconds with accumulated audio as a single blob
- Keep the existing `onDataAvailable` for raw chunk collection
- Accumulate chunks internally and merge them into a single blob on the 10-second interval

**`src/pages/StartLiveCall.tsx`** -- MODIFY
- Replace the current `onDataAvailable` callback (which sends every 1s chunk) with the new `onSegmentReady` callback
- The `transcribeChunk` function receives a complete 10-second blob instead of a tiny fragment
- Add a "Transcribing segment..." indicator between segments

**`supabase/functions/transcribe-call/index.ts`** -- MODIFY
- Add validation for minimum audio size (reject segments under 5KB which are likely empty/corrupt)
- Improve the system prompt to handle segment-based transcription (each call returns one segment's text)
- Add logging for audio size to help debug

---

## Feature 2: Enhance AI Remark Generation

### Current State
The `generate-call-remark` function already has a well-structured prompt with the 5-line CONCERN/OPTIONS/RESOLUTION/OUTCOME/FOLLOW-UP format. It supports multilingual input (Egyptian Arabic, Saudi Arabic, English).

### Enhancement
Add quality guidelines context from the database so the remark is evaluated against actual scorecard criteria, not just generic guidelines.

### File Changes

**`supabase/functions/generate-call-remark/index.ts`** -- MODIFY
- Fetch active `quality_attributes` from the database (using service role key) at the start of each request
- Inject the attribute names and categories into the system prompt as a reference section
- Add a quality assessment line to the remark output: a brief note on which quality areas were demonstrated or missed
- Keep the existing 5-line format as the primary structure; add quality notes as supplementary

**`src/components/live-call/AIRemarkGenerator.tsx`** -- MODIFY
- Display the quality assessment notes below the generated remark (if returned by the function)
- Add a "Copy to CRM" button that copies just the 5-line remark without the quality notes

---

## Feature 3: Activate Text-to-Speech Across All Pages

### Current State
TTS is already working in:
- 51Talk Assist page (each assistant message has a speaker button)
- Web Rater page (each assistant response has a speaker button)

### What Needs Checking/Adding
- **Live Transcription page**: No TTS button currently -- add one so agents can listen back to the transcription
- **Knowledge Base articles**: The `ArticleDetailView` already imports `TextToSpeechButton` -- verify it renders

### File Changes

**`src/components/live-call/LiveTranscription.tsx`** -- MODIFY
- Add a `TextToSpeechButton` in the header area next to "Live Transcription" title
- Pass the current `transcription` text as the speech content
- Only show when transcription text is non-empty

**`src/components/live-call/AIRemarkGenerator.tsx`** -- MODIFY
- Add a `TextToSpeechButton` next to the generated remark so agents can hear the AI remark read aloud
- Position it near the Copy button in the remark header

---

## Feature 4: Small Team Management

### Current Architecture
- `profiles.small_team_id` references `teams.id` -- small teams ARE teams (same table)
- `get_small_team_members(user_id)` RPC returns all users sharing the same `small_team_id`
- `SmallTeamView` component already renders small team metrics
- RLS on `teams`: Admin and BLM can manage; all authenticated can view

### What Needs Building
A "Small Team Management" panel accessible to Admin and Team Leaders that allows:
1. Creating a small team (insert into `teams` table with a descriptive name)
2. Assigning members to that small team (update `profiles.small_team_id`)
3. Viewing which members are in which small team
4. Removing members from a small team (set `small_team_id = null`)

### File Changes

**`src/components/role-overview/SmallTeamManager.tsx`** -- CREATE (new file)
- A card component with:
  - Dropdown to select an existing team (the "big team") to filter context
  - A "Create Small Team" button that opens a dialog (name input + optional leader assignment)
  - A table showing all small teams within the selected big team, with member counts
  - Clicking a small team row expands to show members with Add/Remove buttons
  - Member assignment uses a search dialog (same pattern as TeamProfileManager)
  - Permission checks: `TEAM_CREATE` for creating, admin/TL role check for assignment

**`src/pages/RoleOverview.tsx`** -- MODIFY
- Add a new tab "Small Teams" (visible to admin and team_leader roles)
- Render `SmallTeamManager` component in that tab

### RLS Note
The existing `teams` RLS policy allows Admin and BLM to manage (ALL), but Team Leaders cannot create teams. A migration is needed to add a TL policy:

**Database Migration** -- ADD
- Add RLS policy: "Team leaders can create teams" -- INSERT policy where `has_role(auth.uid(), 'team_leader')` with check `true`
- This allows TLs to create small team entries

---

## Feature 5: Business Unit Creation (Admin Only)

### Current State
- `business_units` table exists but has 0 rows
- RLS already allows admin and BLM to manage
- RoleOverview reads and displays business units but has no creation UI
- `profiles.business_unit_id` can reference business units

### File Changes

**`src/pages/RoleOverview.tsx`** -- MODIFY
- Add a "Create Business Unit" button in the header area (visible only to admin role)
- The button opens a dialog with:
  - Business Unit name (required text input)
  - Manager assignment (optional -- dropdown of users with BLM/OM roles)
- On submit: insert into `business_units`, optionally set `manager_id`
- Log the action to `admin_audit_log`
- Refresh the business units list after creation
- Add a "Delete Business Unit" action on each business unit card (admin only, with confirmation)

---

## File Changes Summary

| File | Action | Description |
|------|--------|-------------|
| `src/hooks/useAudioRecorder.ts` | MODIFY | Add buffered segment mode (10s intervals) |
| `src/pages/StartLiveCall.tsx` | MODIFY | Use segment-based transcription instead of per-chunk |
| `supabase/functions/transcribe-call/index.ts` | MODIFY | Add minimum size validation, improve logging |
| `supabase/functions/generate-call-remark/index.ts` | MODIFY | Fetch quality attributes from DB, add quality notes to output |
| `src/components/live-call/AIRemarkGenerator.tsx` | MODIFY | Show quality notes, add TTS button |
| `src/components/live-call/LiveTranscription.tsx` | MODIFY | Add TTS button for transcription playback |
| `src/components/role-overview/SmallTeamManager.tsx` | CREATE | Small team creation and member assignment UI |
| `src/pages/RoleOverview.tsx` | MODIFY | Add Small Teams tab + Business Unit creation dialog |
| Database migration | CREATE | Add TL team creation RLS policy |

**Total: 1 new component + 7 modified files + 1 database migration**

---

## Technical Notes

### Audio Buffering Strategy
The 10-second interval is a balance between real-time feedback and audio quality. Shorter intervals (5s) would give faster updates but smaller audio segments may have lower transcription accuracy. The buffer merges webm chunks using `new Blob(chunks, { type: 'audio/webm' })` which produces a valid audio file.

### Quality Attributes Integration
The `generate-call-remark` function will fetch from `quality_attributes` table using the service role key (bypassing RLS). This adds ~50ms latency per request but ensures the remark is always aligned with the current scorecard configuration. Attributes are cached in the function's scope for the duration of the request.

### Small Team vs Big Team
Both use the `teams` table. The distinction is: `profiles.team_id` = big team assignment, `profiles.small_team_id` = small team (sub-group) assignment. A user can belong to one big team and one small team simultaneously. The `SmallTeamManager` UI will make this relationship clear by showing small teams nested under their parent big team context.

### Business Unit Hierarchy
Business units sit above teams in the hierarchy. When a business unit is created, teams can be associated with it (future enhancement). For now, the creation flow establishes the business unit record and optionally assigns a manager. Users are associated via `profiles.business_unit_id`.

