
# Admin Interface Implementation Plan

## Overview
Redirect admin key login to a dedicated Admin Dashboard that provides quick access to all admin-only functions: user credential creation, user management, AI access control, and system configuration.

## Changes Required

### 1. Create Admin Dashboard Page
**New file: `src/pages/AdminDashboard.tsx`**

A dedicated landing page for admin users with:
- **Quick Actions Card**: Create new user credentials (prominent button)
- **System Stats**: Total users, teams, business units, pending items
- **Quick Links**: Direct access to Role Overview, System Settings, SharePoint Database
- **Recent Activity**: Recently created users and credential activity
- **AI Access Control Summary**: Quick view of AI usage limits

### 2. Update Admin Login Redirect
**File: `src/pages/AdminLogin.tsx`**

Change line 44:
```typescript
// Before
navigate('/');

// After  
navigate('/admin');
```

### 3. Add Admin Route
**File: `src/App.tsx`**

Add new protected route:
```typescript
<Route path="/admin" element={
  <ProtectedRoute>
    <MainLayout><AdminDashboard /></MainLayout>
  </ProtectedRoute>
} />
```

### 4. Add Admin Nav Item (Optional)
**File: `src/components/layout/AppSidebar.tsx`**

Add "Admin Dashboard" to management nav items (admin-only visibility):
```typescript
{ title: 'Admin Dashboard', url: '/admin', icon: Shield, slug: 'admin-dashboard' }
```

And update tab permissions:
```typescript
'admin-dashboard': ['admin']
```

## Admin Dashboard UI Layout

```text
┌─────────────────────────────────────────────────────────────┐
│  Admin Dashboard                                             │
│  System administration and user management                  │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌─────────┐│
│  │ Total Users │ │   Teams     │ │Business Unit│ │ AI Usage││
│  │     12      │ │      4      │ │      2      │ │  45/100 ││
│  └─────────────┘ └─────────────┘ └─────────────┘ └─────────┘│
├─────────────────────────────────────────────────────────────┤
│  Quick Actions                                               │
│  ┌─────────────────────┐  ┌─────────────────────┐           │
│  │ + Create User       │  │ Manage Roles        │           │
│  │   Credentials       │  │ → Role Overview     │           │
│  └─────────────────────┘  └─────────────────────┘           │
│  ┌─────────────────────┐  ┌─────────────────────┐           │
│  │ AI Access Control   │  │ System Settings     │           │
│  │ → Configure Limits  │  │ → Configure System  │           │
│  └─────────────────────┘  └─────────────────────┘           │
├─────────────────────────────────────────────────────────────┤
│  Recent Users Created                                        │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ Name          │ CRM Name      │ Role    │ Created       ││
│  │ John Doe      │ EGLP-johndoe  │ Agent   │ 2 hours ago   ││
│  │ Jane Smith    │ EGLP-jsmith   │ TL      │ 1 day ago     ││
│  └─────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

## Files to Create/Modify

| File | Action | Description |
|------|--------|-------------|
| `src/pages/AdminDashboard.tsx` | Create | New admin landing page |
| `src/pages/AdminLogin.tsx` | Modify | Change redirect from `/` to `/admin` |
| `src/App.tsx` | Modify | Add `/admin` route |
| `src/components/layout/AppSidebar.tsx` | Modify | Add Admin Dashboard nav item |

## Security Considerations
- The `/admin` route will be protected by `ProtectedRoute`
- Access check can be added to restrict to admin role only
- All database queries will use existing RLS policies

## Technical Details

### AdminDashboard Component Structure
```typescript
export default function AdminDashboard() {
  // Fetch stats: users count, teams, business units
  // Fetch recent users from profiles table
  // Check AI access settings
  
  return (
    // Stats cards (4 columns)
    // Quick actions grid (2x2)
    // Recent users table
  );
}
```

### Dependencies
- Reuses existing components: Card, Button, Table, Badge
- Reuses CreateCredentialsDialog from role-overview
- Imports from existing contexts: useAuth
