
# Plan: Remove Outlook and Teams Integration

## Overview
This plan removes all Microsoft 365 (Outlook and Teams) integration from the project, including pages, components, hooks, context providers, edge functions, and sidebar navigation.

---

## Files to Delete

| File/Directory | Description |
|----------------|-------------|
| `src/pages/OutlookIntegration.tsx` | Outlook email page |
| `src/pages/TeamsIntegration.tsx` | Teams chat page |
| `src/components/outlook/` (entire directory) | Outlook components |
| `src/components/outlook/ComposeEmail.tsx` | Email compose dialog |
| `src/components/outlook/EmailDetail.tsx` | Email detail view |
| `src/components/outlook/EmailList.tsx` | Email list component |
| `src/components/teams/` (entire directory) | Teams components |
| `src/components/teams/ChatList.tsx` | Chat list component |
| `src/components/teams/ChatThread.tsx` | Chat thread component |
| `src/components/teams/PresenceIndicator.tsx` | Presence indicator |
| `src/contexts/MicrosoftAuthContext.tsx` | Microsoft auth provider |
| `src/hooks/useMicrosoftGraph.ts` | Microsoft Graph API hook |
| `supabase/functions/microsoft-graph-proxy/` | Edge function for Graph API |

**Total: 12 files + 2 directories to delete**

---

## Files to Modify

### 1. `src/App.tsx`
**Changes:**
- Remove import for `MicrosoftAuthProvider`
- Remove imports for `OutlookIntegration` and `TeamsIntegration` pages
- Remove `<MicrosoftAuthProvider>` wrapper from component tree
- Remove routes for `/outlook-integration` and `/teams-integration`

### 2. `src/components/layout/AppSidebar.tsx`
**Changes:**
- Remove `Mail` and `Video` icon imports from lucide-react
- Remove `outlook-integration` and `teams-integration` from `tabPermissions` object
- Remove the `communicationNavItems` array entirely
- Remove the `filteredCommunicationNav` filtering logic
- Remove the "Communication" sidebar group section from the JSX

### 3. `supabase/config.toml`
**Changes:**
- Remove the `[functions.microsoft-graph-proxy]` configuration section

---

## Dependency Cleanup

The `@azure/msal-browser` package is only used by the Microsoft integration. After removal:
- **Can be uninstalled:** `@azure/msal-browser` (version ^5.1.0)

---

## Summary of Changes

```text
DELETE:
├── src/pages/OutlookIntegration.tsx
├── src/pages/TeamsIntegration.tsx
├── src/components/outlook/
│   ├── ComposeEmail.tsx
│   ├── EmailDetail.tsx
│   └── EmailList.tsx
├── src/components/teams/
│   ├── ChatList.tsx
│   ├── ChatThread.tsx
│   └── PresenceIndicator.tsx
├── src/contexts/MicrosoftAuthContext.tsx
├── src/hooks/useMicrosoftGraph.ts
└── supabase/functions/microsoft-graph-proxy/index.ts

MODIFY:
├── src/App.tsx (remove provider + routes)
├── src/components/layout/AppSidebar.tsx (remove nav items)
└── supabase/config.toml (remove function config)
```

---

## Technical Details

### App.tsx Changes
Remove lines 7, 30-31, 40, 126-135 (MicrosoftAuthProvider and related routes)

### AppSidebar.tsx Changes
- Remove lines 18-19 (Mail, Video icons)
- Remove lines 83-86 (permission entries)
- Remove lines 119-123 (communicationNavItems array)
- Remove line 152 (filteredCommunicationNav)
- Remove lines 227-236 (Communication sidebar group JSX)

### Edge Function Deletion
The `microsoft-graph-proxy` edge function will be deleted from both the codebase and the deployed functions.
