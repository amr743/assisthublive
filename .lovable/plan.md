

# Plan: Hide Integration Details from Non-Admin Users

## Problem

The `MiroBoardViewer` component on the Coaching Hub page (line 399) is visible to **all users**, exposing internal integration details (Miro board links, n8n workflow documentation) that should only be visible to admins.

The SystemSettings page already correctly gates its integration panels (`IntegrationFlowDashboard`, `DeploymentStatusPanel`, `SystemArchitecturePanel`) behind `role === 'admin'`.

## Change

### `src/pages/CoachingHub.tsx`

Wrap the `<MiroBoardViewer />` render (line 398-399) in an admin-only check:

```tsx
{role === 'admin' && <MiroBoardViewer />}
```

This is a single-line change. The `role` variable is already available from `useAuth()` on line 33.

## Files Modified

- `src/pages/CoachingHub.tsx` — conditionally render `MiroBoardViewer` only for admin role

