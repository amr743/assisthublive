

# Microsoft Teams & Outlook Integration Plan

## Overview
This plan implements full Microsoft 365 integration for Teams chat/meetings and Outlook email/calendar functionality in the AssistHub sidebar, with all actions logged to the database.

---

## Prerequisites & Setup Requirements

### Microsoft Azure AD Configuration
Before implementation, the following must be set up in Azure Portal:

1. **Azure AD App Registration**
   - Register new application at portal.azure.com
   - Configure redirect URI: `https://assisthubvo.lovable.app/auth/callback/microsoft`
   - Generate Client Secret

2. **API Permissions Required**
   - `User.Read` - Sign in and read user profile
   - `Mail.Read` - Read user mail
   - `Mail.Send` - Send mail as user
   - `Calendars.ReadWrite` - Read and write calendars
   - `Chat.ReadWrite` - Read and send Teams messages
   - `OnlineMeetings.ReadWrite` - Create and manage Teams meetings
   - `ChannelMessage.Send` - Send channel messages

3. **Secrets to Configure**
   - `MICROSOFT_CLIENT_ID` (already exists)
   - `MICROSOFT_CLIENT_SECRET` (new - required)
   - `MICROSOFT_TENANT_ID` (already exists)

---

## Technical Architecture

```text
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (React)                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │ TeamsSidebar │  │OutlookSidebar│  │ CalendarSidebar    │  │
│  └──────┬──────┘  └──────┬──────┘  └──────────┬──────────┘  │
└─────────┼────────────────┼─────────────────────┼─────────────┘
          │                │                     │
          ▼                ▼                     ▼
┌─────────────────────────────────────────────────────────────┐
│                   Edge Functions                             │
│  ┌────────────────┐  ┌────────────────┐  ┌───────────────┐  │
│  │ms-teams-proxy  │  │ms-outlook-proxy│  │ms-calendar-   │  │
│  │                │  │                │  │proxy          │  │
│  └───────┬────────┘  └───────┬────────┘  └──────┬────────┘  │
└──────────┼───────────────────┼──────────────────┼────────────┘
           │                   │                  │
           ▼                   ▼                  ▼
┌─────────────────────────────────────────────────────────────┐
│                 Microsoft Graph API                          │
│     graph.microsoft.com/v1.0                                 │
└─────────────────────────────────────────────────────────────┘
```

---

## Implementation Plan

### Phase 1: Microsoft OAuth Setup

**1.1 Create Microsoft Auth Edge Function**

New file: `supabase/functions/ms-auth/index.ts`
- Handle OAuth 2.0 authorization code flow
- Exchange code for access/refresh tokens
- Store tokens securely in database
- Refresh tokens before expiration

**1.2 Database Schema for Tokens**

New table: `user_microsoft_tokens`
- `user_id` (FK to profiles)
- `access_token` (encrypted)
- `refresh_token` (encrypted)
- `expires_at` (timestamp)
- `scopes` (jsonb array)

**1.3 Connect Microsoft Account UI**

Update Auth page or Settings to allow users to connect their Microsoft 365 account.

---

### Phase 2: Teams Integration

**2.1 Teams Chat Edge Function**

New file: `supabase/functions/ms-teams-proxy/index.ts`

Endpoints:
- `GET /chats` - List user's Teams chats
- `GET /chats/{id}/messages` - Get messages from a chat
- `POST /chats/{id}/messages` - Send message to chat
- `GET /me/joinedTeams` - List joined teams
- `GET /teams/{id}/channels` - List team channels
- `POST /teams/{id}/channels/{id}/messages` - Post to channel

**2.2 Teams Meetings Edge Function**

New file: `supabase/functions/ms-teams-meetings/index.ts`

Endpoints:
- `GET /me/calendar/events` - List meetings
- `POST /me/onlineMeetings` - Create Teams meeting
- `DELETE /me/onlineMeetings/{id}` - Cancel meeting

**2.3 Teams Sidebar Component**

New file: `src/components/microsoft/TeamsSidebar.tsx`

Features:
- Chat list with unread indicators
- Message thread view
- Compose new message
- Quick meeting scheduler
- Real-time message notifications

---

### Phase 3: Outlook Integration

**3.1 Outlook Mail Edge Function**

New file: `supabase/functions/ms-outlook-proxy/index.ts`

Endpoints:
- `GET /me/messages` - List inbox messages
- `GET /me/messages/{id}` - Get single email
- `POST /me/sendMail` - Send email
- `PATCH /me/messages/{id}` - Mark read/unread
- `DELETE /me/messages/{id}` - Delete email

**3.2 Outlook Calendar Edge Function**

New file: `supabase/functions/ms-calendar-proxy/index.ts`

Endpoints:
- `GET /me/calendar/events` - List calendar events
- `POST /me/calendar/events` - Create event
- `PATCH /me/calendar/events/{id}` - Update event
- `DELETE /me/calendar/events/{id}` - Delete event

**3.3 Outlook Sidebar Component**

New file: `src/components/microsoft/OutlookSidebar.tsx`

Features:
- Inbox view with preview
- Email composition modal
- Reply/Forward actions
- Folder navigation (Inbox, Sent, Drafts)

**3.4 Calendar Sidebar Component**

New file: `src/components/microsoft/CalendarSidebar.tsx`

Features:
- Day/Week view
- Event creation dialog
- Sync with Teams meetings
- Event reminders

---

### Phase 4: Sidebar Integration

**4.1 Update App Sidebar**

Modify `src/components/layout/AppSidebar.tsx`:
- Add Microsoft Teams icon/link
- Add Outlook Mail icon/link
- Add Calendar icon/link
- Show notification badges

**4.2 Create Collapsible Panels**

New layout allowing side panels to overlay or dock:
- Teams panel (right side)
- Outlook panel (right side)
- Calendar panel (right side)

---

### Phase 5: Database Logging

**5.1 Microsoft Activity Log Table**

New table: `microsoft_activity_log`
- `id` (uuid)
- `user_id` (FK)
- `action_type` (email_sent, chat_message, meeting_created, etc.)
- `target_details` (jsonb - recipient, subject, etc.)
- `created_at` (timestamp)

**5.2 Log All Actions**

Every Microsoft Graph API call is logged:
- Emails sent/received
- Chat messages sent
- Meetings created/joined
- Calendar events modified

---

## Files to Create

| File | Purpose |
|------|---------|
| `supabase/functions/ms-auth/index.ts` | OAuth token management |
| `supabase/functions/ms-teams-proxy/index.ts` | Teams chat API proxy |
| `supabase/functions/ms-teams-meetings/index.ts` | Teams meetings API |
| `supabase/functions/ms-outlook-proxy/index.ts` | Outlook mail API |
| `supabase/functions/ms-calendar-proxy/index.ts` | Calendar API |
| `src/components/microsoft/TeamsSidebar.tsx` | Teams chat UI |
| `src/components/microsoft/OutlookSidebar.tsx` | Email UI |
| `src/components/microsoft/CalendarSidebar.tsx` | Calendar UI |
| `src/components/microsoft/MicrosoftAuthButton.tsx` | Connect account |
| `src/hooks/useMicrosoftAuth.ts` | Auth state management |
| `src/hooks/useTeamsChat.ts` | Teams chat hooks |
| `src/hooks/useOutlookMail.ts` | Email hooks |
| `src/hooks/useOutlookCalendar.ts` | Calendar hooks |

## Files to Modify

| File | Changes |
|------|---------|
| `src/components/layout/AppSidebar.tsx` | Add Microsoft integration links |
| `src/components/layout/MainLayout.tsx` | Add side panel slots |
| `supabase/config.toml` | Add new edge function configs |

---

## Database Migrations Required

1. **user_microsoft_tokens** - Store OAuth tokens per user
2. **microsoft_activity_log** - Log all Microsoft actions

---

## Security Considerations

- Access tokens stored encrypted in database
- Refresh tokens rotated on each use
- User can only access their own Microsoft data
- All API calls go through edge functions (no direct Graph API from frontend)
- Admin audit log captures Microsoft-related actions

---

## Miro Documentation

Visual flow diagrams will be created in the existing Miro workspace (Board ID: `uXjVGHKq4pk=`) documenting:
- OAuth authentication flow
- Teams message flow
- Outlook email flow
- Calendar sync flow

---

## Required User Action

Before implementation can begin, you need to:

1. **Create Azure AD App** at https://portal.azure.com
   - Go to Azure Active Directory → App registrations → New registration
   - Set redirect URI to: `https://assisthubvo.lovable.app/auth/callback/microsoft`
   - Note the Application (client) ID
   - Create a client secret under Certificates & secrets

2. **Configure API Permissions**
   - Add all permissions listed above
   - Grant admin consent if required

3. **Provide the Client Secret**
   - The `MICROSOFT_CLIENT_ID` and `MICROSOFT_TENANT_ID` secrets already exist
   - You'll need to provide the new `MICROSOFT_CLIENT_SECRET`

---

## Testing Checklist

After implementation:
1. Connect Microsoft account via OAuth flow
2. View Teams chats and send a message
3. Schedule a Teams meeting
4. View Outlook inbox and read an email
5. Compose and send an email
6. Create a calendar event
7. Verify all actions logged to database
8. Verify notifications appear in sidebar

