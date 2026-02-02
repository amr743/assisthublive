

# Microsoft Graph API Integration & Navigation Update

## Overview

Transform the current iframe-based Outlook and Teams pages into **real API-powered integrations** using Microsoft Graph API, and update navigation routes from `/team-email` and `/team-chat` to `/outlook-integration` and `/teams-integration`.

---

## Current State

| Component | Current Implementation |
|-----------|----------------------|
| Outlook (`/team-email`) | Iframe embed with fallback UI |
| Teams (`/team-chat`) | Iframe embed with fallback UI + mock status data |
| Microsoft Auth | Not configured |
| Navigation | `/team-email`, `/team-chat` routes |

## Target State

| Component | New Implementation |
|-----------|-------------------|
| Outlook (`/outlook-integration`) | Real email list, compose, send via Graph API |
| Teams (`/teams-integration`) | Real chat list, messages, presence via Graph API |
| Microsoft Auth | OAuth2 with MSAL browser library |
| Navigation | `/outlook-integration`, `/teams-integration` routes |

---

## Architecture

```text
+-------------------+     +----------------------+     +-------------------+
|   React Frontend  | --> | Backend Functions    | --> | Microsoft Graph   |
|   (MSAL Auth)     |     | (Token Exchange)     |     | API               |
+-------------------+     +----------------------+     +-------------------+
        |                          |                           |
        v                          v                           v
  - Login popup            - Validate tokens           - /me/messages
  - Token storage          - Proxy API calls           - /me/chats  
  - Refresh tokens         - Handle errors             - /me/presence
```

---

## Implementation Steps

### Phase 1: Microsoft App Registration (User Action Required)

Before implementation, you'll need to register an Azure AD application:

1. Go to [Azure Portal](https://portal.azure.com) → Azure Active Directory → App registrations
2. Click **New registration**
3. Configure:
   - Name: `51Talk Assist Hub`
   - Redirect URI: `https://id-preview--2f1ff3bd-1ee7-49f7-ac48-7b053c177d94.lovable.app` (SPA type)
4. Under **API permissions**, add:
   - `Mail.Read`, `Mail.Send` (for Outlook)
   - `Chat.Read`, `ChannelMessage.Read.All`, `Presence.Read` (for Teams)
   - `User.Read` (basic profile)
5. Copy **Application (client) ID** and **Directory (tenant) ID**

---

### Phase 2: Backend Edge Function

Create `supabase/functions/microsoft-graph-proxy/index.ts`:

- Handles token validation
- Proxies requests to Microsoft Graph API
- Supports endpoints:
  - `GET /messages` - Fetch inbox emails
  - `POST /messages/send` - Send email
  - `GET /chats` - Fetch Teams chats
  - `GET /chats/{id}/messages` - Fetch chat messages
  - `GET /presence` - Get user presence status

---

### Phase 3: Frontend Auth Context

Create `src/contexts/MicrosoftAuthContext.tsx`:

- Initialize MSAL browser client
- Handle OAuth2 login/logout
- Manage access tokens with automatic refresh
- Expose `signInWithMicrosoft()`, `signOut()`, `getAccessToken()`

---

### Phase 4: Update Routes & Navigation

**App.tsx changes:**
- Change `/team-email` → `/outlook-integration`
- Change `/team-chat` → `/teams-integration`

**AppSidebar.tsx changes:**
- Update `communicationNavItems` URLs
- Keep labels as "Team Email" and "Team Chat"

---

### Phase 5: Outlook Integration Page

Rebuild `src/pages/OutlookIntegration.tsx`:

**Features:**
- Email inbox list with sender, subject, preview
- Compose new email dialog
- Send email functionality
- Mark as read/unread
- Search emails
- Folder navigation (Inbox, Sent, Drafts)

**Components to create:**
- `src/components/outlook/EmailList.tsx`
- `src/components/outlook/EmailDetail.tsx`
- `src/components/outlook/ComposeEmail.tsx`

---

### Phase 6: Teams Integration Page

Rebuild `src/pages/TeamsIntegration.tsx`:

**Features:**
- Chat/channel list
- Real-time presence indicators
- Message thread view
- Send message functionality
- User search

**Components to create:**
- `src/components/teams/ChatList.tsx`
- `src/components/teams/ChatThread.tsx`
- `src/components/teams/PresenceIndicator.tsx`

---

## Files to Create/Modify

| File | Action | Purpose |
|------|--------|---------|
| `supabase/functions/microsoft-graph-proxy/index.ts` | Create | API proxy for Graph calls |
| `src/contexts/MicrosoftAuthContext.tsx` | Create | MSAL auth provider |
| `src/hooks/useMicrosoftGraph.ts` | Create | Graph API hooks |
| `src/components/outlook/EmailList.tsx` | Create | Email list component |
| `src/components/outlook/EmailDetail.tsx` | Create | Email detail view |
| `src/components/outlook/ComposeEmail.tsx` | Create | Compose email dialog |
| `src/components/teams/ChatList.tsx` | Create | Chat list component |
| `src/components/teams/ChatThread.tsx` | Create | Chat messages view |
| `src/components/teams/PresenceIndicator.tsx` | Create | Online status badge |
| `src/pages/OutlookIntegration.tsx` | Rewrite | Full Outlook integration |
| `src/pages/TeamsIntegration.tsx` | Rewrite | Full Teams integration |
| `src/App.tsx` | Modify | Update routes |
| `src/components/layout/AppSidebar.tsx` | Modify | Update nav URLs |
| `supabase/config.toml` | Modify | Add new edge function |

---

## Required Secrets

Before I can implement this, you'll need to provide these credentials:

| Secret Name | Description | Where to get it |
|-------------|-------------|-----------------|
| `MICROSOFT_CLIENT_ID` | Azure AD App Client ID | Azure Portal → App registrations |
| `MICROSOFT_TENANT_ID` | Azure AD Directory/Tenant ID | Azure Portal → App registrations |

These will be stored securely and used by the backend function.

---

## Security Considerations

1. **Token handling**: Access tokens stored in memory only, refresh tokens handled by MSAL
2. **API proxy**: All Graph API calls go through the backend function to prevent token exposure
3. **Scope limitations**: Only request minimum required permissions
4. **RLS integration**: Link Microsoft identity to existing user profiles where possible

---

## User Experience

**Before (current):**
- Iframe often blocked by org security
- No real data integration
- Manual "Open in New Tab" workaround

**After (new):**
- Native email/chat interface within the app
- Real-time data from Microsoft 365
- Seamless authentication with SSO
- No iframe restrictions

---

## Dependencies

Will need to install:
- `@azure/msal-browser` - Microsoft Authentication Library for browser

---

## Next Steps After Approval

1. You provide Microsoft Azure AD credentials (Client ID & Tenant ID)
2. I implement the full integration
3. Test with your Microsoft 365 account
4. Deploy and verify

