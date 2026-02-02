
# Voice Selection, Error Handling & MCP Integration Plan

## Overview
This plan covers four main enhancements:
1. Voice selection dropdown for TTS (Sarah/Brian voices)
2. Error handling for ElevenLabs rate limits
3. MCP connector integrations (Notion, n8n, Miro)

---

## Part 1: Voice Selection Dropdown

### Current State
The TTS button uses a hardcoded voice (Sarah - EXAVITQu4vr4xnSDxMaL). The edge function already supports a `voiceId` parameter, but the UI doesn't expose it.

### Enhancement
Add a voice selection dropdown component that lets users choose between available voices.

### Available Voices
| Voice | ID | Description |
|-------|-----|-------------|
| Sarah | EXAVITQu4vr4xnSDxMaL | Clear, professional female voice (default) |
| Brian | nPczCjzI2devNBz1zQrb | Professional male voice |

### Implementation

#### New Component: VoiceSelector.tsx
```text
Location: src/components/shared/VoiceSelector.tsx

Features:
- Dropdown with voice options
- Persists selection to localStorage
- Returns selected voiceId
```

#### Update TextToSpeechButton
```text
Changes:
1. Add optional voiceId prop
2. Pass voiceId to edge function request
3. Add voice selector next to button (optional)
```

#### Component Structure
```text
┌────────────────────────────────────────────┐
│ [🔊] [▼ Sarah ▼] ───────────────────       │
│                                            │
│ Dropdown options:                          │
│  • Sarah (Female, Professional)            │
│  • Brian (Male, Professional)              │
└────────────────────────────────────────────┘
```

### Files to Modify
| File | Change |
|------|--------|
| `src/components/shared/TextToSpeechButton.tsx` | Add voiceId prop, update fetch call |
| `src/components/shared/VoiceSelector.tsx` | New - Voice dropdown component |
| `src/pages/FiveTalkAssist.tsx` | Add voice selector to chat |
| `src/pages/KnowledgeBase.tsx` | Add voice selector to article view |
| `src/pages/WebRater.tsx` | Add voice selector to responses |

---

## Part 2: ElevenLabs Rate Limit Error Handling

### Problem
ElevenLabs free tier has rate limits that trigger "unusual activity" errors (HTTP 401/429). Users see a generic error message.

### Solution
Add specific error detection and user-friendly messaging for rate limits.

### Error Handling Strategy

#### Edge Function Updates
```text
File: supabase/functions/elevenlabs-tts/index.ts

Changes:
1. Detect rate limit errors (401, 429)
2. Return specific error codes
3. Include retry-after header info if available
```

#### Client-Side Updates
```text
File: src/components/shared/TextToSpeechButton.tsx

Changes:
1. Parse error response for rate limit indicators
2. Show user-friendly toast with explanation
3. Optional: Add cooldown timer UI
```

### Error Messages
| Error | User Message |
|-------|--------------|
| Rate limit (429) | "Voice service is busy. Please wait a moment and try again." |
| Auth error (401) | "Voice service temporarily unavailable. Please try again in a few minutes." |
| Quota exceeded | "Daily voice limit reached. Try again tomorrow." |
| Generic error | "Failed to generate speech. Please try again." |

### UI Enhancement
```text
When rate limited:
┌────────────────────────────────────────────┐
│ [🔊 Cooldown: 30s]                         │
│                                            │
│ Button disabled with countdown timer       │
│ Re-enables automatically after cooldown    │
└────────────────────────────────────────────┘
```

---

## Part 3: MCP Connector Integrations

Three MCP connectors are available: Notion, n8n, and Miro. Each offers unique capabilities for enhancing the platform.

### 3.1 Notion Integration

#### Use Cases
1. **Knowledge Base Sync**: Search and import articles from team's Notion workspace
2. **Training Documentation**: Access training materials stored in Notion
3. **SOPs and Policies**: Fetch standard operating procedures

#### Implementation: Knowledge Base Notion Search

```text
New Feature: "Search Notion" button in Knowledge Base

Flow:
1. User clicks "Search Notion"
2. Modal opens with search input
3. Agent uses notion-search tool to find relevant pages
4. Results shown with "Import" button
5. Import creates local article from Notion content
```

#### UI Component: NotionSearchModal.tsx
```text
Location: src/components/knowledge-base/NotionSearchModal.tsx

Features:
- Search input field
- Results list with titles and previews
- Import button for each result
- Loading states
```

### 3.2 n8n Workflow Integration

#### Use Cases
1. **Coaching Ticket Automation**: Trigger workflows when coaching tickets are created
2. **Escalation Workflows**: Automate ticket escalation based on rules
3. **Data Export**: Run scheduled exports to external systems

#### Implementation: Workflow Trigger Panel

```text
New Feature: "Automations" panel in System Settings

Flow:
1. Display available n8n workflows
2. Show workflow descriptions and triggers
3. Manual trigger button for testing
4. Status indicators for active workflows
```

#### UI Component: WorkflowPanel.tsx
```text
Location: src/components/settings/WorkflowPanel.tsx

Features:
- List available workflows (via search_workflows)
- Get details for each (via get_workflow_details)
- Execute button with input form
- Execution status and results
```

### 3.3 Miro Integration

#### Use Cases
1. **Process Diagrams**: Display training process flows from Miro
2. **Coaching Visual Aids**: Access visual materials for coaching sessions
3. **Team Collaboration Boards**: View shared team boards

#### Implementation: Miro Board Viewer

```text
New Feature: "Process Maps" section in Coaching Hub

Flow:
1. Display linked Miro boards
2. Explore frames and documents
3. View diagrams and tables
4. Read document content for training
```

#### UI Component: MiroBoardViewer.tsx
```text
Location: src/components/coaching/MiroBoardViewer.tsx

Features:
- Board exploration (via context_explore)
- Content viewing (via context_get)
- Table data display (via table_list_rows)
- Document reading (via doc_read)
```

---

## Part 4: Implementation Files Summary

### New Files to Create
| File | Purpose |
|------|---------|
| `src/components/shared/VoiceSelector.tsx` | Voice selection dropdown |
| `src/components/knowledge-base/NotionSearchModal.tsx` | Notion content search |
| `src/components/settings/WorkflowPanel.tsx` | n8n workflow management |
| `src/components/coaching/MiroBoardViewer.tsx` | Miro board viewer |

### Files to Update
| File | Changes |
|------|---------|
| `src/components/shared/TextToSpeechButton.tsx` | Voice selection, error handling |
| `supabase/functions/elevenlabs-tts/index.ts` | Rate limit error detection |
| `src/pages/KnowledgeBase.tsx` | Notion search button |
| `src/pages/SystemSettings.tsx` | Workflow panel |
| `src/pages/CoachingHub.tsx` | Miro board viewer |

---

## Part 5: Implementation Order

### Phase 1: Voice Selection & Error Handling (Priority)
1. Create VoiceSelector component
2. Update TextToSpeechButton with voice prop
3. Update edge function error handling
4. Add error-specific toast messages
5. Add cooldown timer for rate limits

### Phase 2: Notion Integration
1. Create NotionSearchModal component
2. Add "Search Notion" button to Knowledge Base
3. Implement import functionality

### Phase 3: n8n Integration
1. Create WorkflowPanel component
2. Add to System Settings
3. Implement workflow execution UI

### Phase 4: Miro Integration
1. Create MiroBoardViewer component
2. Add to Coaching Hub
3. Implement board exploration features

---

## Technical Notes

### Voice Selection Storage
```text
localStorage key: 'tts-voice-preference'
Default: 'EXAVITQu4vr4xnSDxMaL' (Sarah)
```

### Error Response Format
```text
Edge function returns:
{
  success: false,
  error: "message",
  errorType: "rate_limit" | "quota_exceeded" | "auth_error" | "unknown",
  retryAfter?: number // seconds
}
```

### MCP Tool Usage
The MCP connector tools are available to the agent for building features but cannot be called directly from the frontend. The integrations will be implemented as:
1. **Agent-assisted features**: User requests trigger agent to use MCP tools
2. **Manual import**: Agent retrieves data and creates local copies
3. **Display widgets**: Show data from previous agent operations

---

## User Experience Summary

### Voice Selection
- Simple dropdown next to TTS button
- Persisted preference across sessions
- Clear voice descriptions

### Rate Limit Handling
- User-friendly error messages
- Visual cooldown timer
- Automatic retry when available

### MCP Integrations
- Seamless access to Notion content
- Workflow automation visibility
- Visual training materials from Miro
