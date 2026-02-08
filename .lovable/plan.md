

# Monitor Reliability Fix Pack v1

## Overview

This fix pack addresses three core issues in the Monitor tab: audio playback interruption during UI interactions, silent button/action failures, and AI integration reliability. The fixes ensure stable audio playback across tab switches, proper error surfacing for all actions, and robust AI call handling with diagnostics.

## Problem Analysis

### A) Audio Player Issue
The `<audio>` element in `AudioUploader.tsx` (line 135) is rendered *inside* the component's conditional return block. When the user switches Monitor sub-tabs (Upload / Remark / Scorecard / Coaching), React's `TabsContent` unmounts the inactive tab content. This destroys the `<audio>` element, stopping playback and losing the current position.

Additionally, the audio URL is a signed URL with a 1-hour expiry. If the user spends time on the audit, the URL can expire, making the audio unplayable without re-uploading.

### B) Tabs & Buttons
All Monitor tab buttons have proper `onClick` handlers and loading states. The actual risk is silent failures: when edge functions return errors (RLS blocks, rate limits, missing env vars), the error messages are generic ("Failed to analyze"). There is no diagnostics panel for admins to inspect what went wrong.

### C) AI Integrations
The edge functions (`kb-smart-search`, `kb-copilot-answer`, `analyze-call-quality`, `full-call-audit`) are all properly deployed and wired. The main reliability gaps are:
- No explicit surfacing of rate limit (429) or payment required (402) errors to the user
- No health check mechanism to verify connectivity before starting a long pipeline
- The `transcribe-call` function receives `audio_url` from the client but the edge function expects `audio` (base64) -- parameter name mismatch

## Technical Plan

### A1. Persistent Audio Player Context

Create a React context that holds audio playback state and a single `useRef<HTMLAudioElement>()` at the Monitor page level, so it survives tab switches.

**New file: `src/contexts/MonitorAudioContext.tsx`**

```
- audioUrl: string
- isPlaying: boolean
- currentTime: number
- duration: number
- volume: number
- playbackRate: number
- setAudioUrl(url): void
- play/pause/seek/setVolume/setRate methods
```

The context renders a hidden `<audio>` element that persists across all Monitor sub-tabs.

### A2. Persistent Audio Bar in Monitor Page

**File: `src/pages/Monitor.tsx`**

- Wrap the entire Monitor page in `<MonitorAudioProvider>`
- Add a sticky audio player bar at the bottom of the Monitor page (above tabs) that shows:
  - File name
  - Play/Pause button
  - Progress bar with seek
  - Current time / duration
  - Playback speed selector (0.5x, 1x, 1.5x, 2x)
  - Volume control
- This bar renders only when `audioUrl` is set
- It stays visible regardless of which sub-tab is active

### A3. Update AudioUploader to Use Context

**File: `src/components/monitor/AudioUploader.tsx`**

- Remove the inline `<audio>` element from the component
- After successful upload, call `setAudioUrl(signedUrl)` from the context
- Show a "File uploaded" card with file name and a play button that triggers context play
- On clear, call `setAudioUrl('')` to stop and reset

### A4. Longer Signed URL Expiry

**File: `src/components/monitor/AudioUploader.tsx`**

Change `createSignedUrl(fileName, 3600)` to `createSignedUrl(fileName, 14400)` (4 hours) to prevent expiry during long audit sessions.

### B1. Enhanced Error Surfacing

**File: `src/components/monitor/CallUploadTab.tsx`**

Update all `catch` blocks to parse and display specific error types:
- If error contains "rate limit" or status 429: show "AI rate limit reached. Please wait a moment and try again."
- If error contains "402" or "payment": show "AI credits exhausted. Contact admin."
- If error contains "RLS" or "policy": show "Permission denied. Check your role access."
- If error contains "not found" or "404": show "Service endpoint not available."
- Default: show the actual error message instead of generic text

Apply the same pattern to:
- `RemarkAuditTab.tsx` (handleAnalyze)
- `CoachingTicketTab.tsx` (handleGenerateCoaching, handleSubmit)
- `QualityScorecardTab.tsx` (fetchAttributes)

### B2. Fix Transcribe Call Parameter Mismatch

**File: `src/components/monitor/CallUploadTab.tsx`**

The `handleTranscribe` function sends `{ audio_url: auditData.audioUrl }` but the edge function `transcribe-call` expects `{ audio }` (base64 data). Fix by:
- Fetching the audio file from the signed URL
- Converting to base64
- Sending as `{ audio: base64String }`

### B3. Admin Diagnostics Panel

**New file: `src/components/monitor/DiagnosticsPanel.tsx`**

An admin-only collapsible panel at the bottom of the Monitor page showing:
- Last 5 API calls made (function name, status code, duration, error message)
- Current user role and scopes (team_id, business_line_id)
- AI service status (Lovable API key configured, OpenAI fallback configured)
- Storage bucket accessibility

Track API calls by wrapping `supabase.functions.invoke` in a logging utility:

**New file: `src/hooks/useApiDiagnostics.ts`**

```
- apiCalls: Array<{ fn, status, duration, error, timestamp }>
- invokeWithDiagnostics(fnName, body): wraps supabase.functions.invoke and logs result
- clearLogs()
```

### C1. AI Error Handling in Edge Functions

**Files: `supabase/functions/full-call-audit/index.ts`, `supabase/functions/analyze-call-quality/index.ts`**

Update the `callAI` helper to:
- Return structured error information including the HTTP status code
- On 429: return `{ error: "rate_limited", retryAfter: response.headers.get('retry-after') }`
- On 402: return `{ error: "payment_required" }`
- Pass these through to the client response so the frontend can display specific messages

### C2. Health Check Edge Function

**New file: `supabase/functions/monitor-health-check/index.ts`**

An admin-only endpoint that tests:
1. Auth session validation (is the token valid?)
2. Database read (can we read 1 row from `quality_attributes`?)
3. Storage access (can we list files in `audit-uploads`?)
4. AI gateway ping (send a minimal 1-token request to Lovable AI)
5. OpenAI fallback ping (if `assisthub` key is set, test with minimal request)

Returns pass/fail for each check with response times.

**Frontend: Add health check button to `DiagnosticsPanel.tsx`**

### C3. Update config.toml

Add the new edge function:

```
[functions.monitor-health-check]
verify_jwt = false
```

## File Change Summary

| File | Action | Description |
|------|--------|-------------|
| `src/contexts/MonitorAudioContext.tsx` | New | Audio player context with persistent `<audio>` element |
| `src/pages/Monitor.tsx` | Edit | Wrap in audio provider, add sticky player bar, add diagnostics panel |
| `src/components/monitor/AudioUploader.tsx` | Edit | Remove inline `<audio>`, use context, extend signed URL expiry |
| `src/components/monitor/CallUploadTab.tsx` | Edit | Fix transcribe parameter mismatch, enhanced error messages |
| `src/components/monitor/RemarkAuditTab.tsx` | Edit | Enhanced error messages |
| `src/components/monitor/CoachingTicketTab.tsx` | Edit | Enhanced error messages |
| `src/components/monitor/QualityScorecardTab.tsx` | Edit | Enhanced error messages |
| `src/components/monitor/DiagnosticsPanel.tsx` | New | Admin-only diagnostics panel |
| `src/hooks/useApiDiagnostics.ts` | New | API call logging and diagnostics hook |
| `supabase/functions/monitor-health-check/index.ts` | New | Health check endpoint |
| `supabase/functions/full-call-audit/index.ts` | Edit | Better error classification in AI calls |
| `supabase/functions/analyze-call-quality/index.ts` | Edit | Better error classification in AI calls |
| `supabase/config.toml` | Edit | Add monitor-health-check function |

## Audio Player Behavior After Fix

```text
User uploads audio file
  |
  v
AudioUploader uploads to Supabase Storage
  |
  v
Gets signed URL (4-hour expiry) -> sets context audioUrl
  |
  v
Sticky player bar appears at bottom of Monitor page
  |
  v
User clicks Play -> audio starts
  |
  v
User switches to Scorecard tab -> audio KEEPS PLAYING
  (TabsContent unmounts Upload tab, but audio element is in context)
  |
  v
User switches to Coaching tab -> audio KEEPS PLAYING
  |
  v
User clicks "Clear" in Upload tab -> context resets, player bar hides
```

