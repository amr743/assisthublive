

# Add Role Permissions Summary Panel to Admin Dashboard

## Overview

A new "Permissions" tab will be added to the Admin Dashboard that displays a comprehensive, interactive summary of every role's granted actions, organized by category. This gives admins a single view to audit and understand the full permission matrix across all 13 roles without needing to query the database directly.

## What You'll See

- A new **"Permissions"** tab in the Admin Dashboard (alongside Overview, Credentials, User Profiles, Activity History)
- A **role selector** at the top to pick which role to inspect (defaulting to "Agent")
- A **summary bar** showing total permission count and a breakdown of scope types (all / team / small_team / self)
- An **accordion-style layout** grouped by category (e.g., "User Management", "Coaching Management", "Knowledge Base"), each showing:
  - Action name and code
  - Scope badge (color-coded: blue for "all", green for "team", teal for "small_team", gray for "self")
  - Warning icon for dangerous actions
  - Confirmation-required indicator
- A **comparison mode** toggle that shows a compact table with all roles as columns and categories as rows, with permission counts in each cell

## Technical Plan

### New Component: `src/components/admin/RolePermissionsSummary.tsx`

This component will:

1. **Fetch data** from `action_permissions` joined with `system_actions` using the Supabase client:
   ```text
   SELECT ap.role, sa.action_code, sa.action_name, sa.category,
          ap.scope_type, sa.requires_confirmation, sa.is_dangerous
   FROM action_permissions ap
   JOIN system_actions sa ON ap.action_id = sa.id
   WHERE ap.can_execute = true
   ORDER BY ap.role, sa.category, sa.action_code
   ```

2. **State management:**
   - `selectedRole`: which role to view in detail (default: 'agent')
   - `viewMode`: 'detail' or 'matrix' for toggling between single-role detail and multi-role comparison
   - `permissionsData`: the full fetched dataset, grouped client-side

3. **Detail View** (single role selected):
   - Role selector dropdown using existing `Select` component
   - Stats row: total actions count, scope breakdown badges
   - Accordion per category with individual action rows inside
   - Each action row shows: action name, action code (monospace), scope badge, and danger/confirmation icons

4. **Matrix View** (comparison):
   - Table with categories as rows and roles as columns
   - Each cell shows the count of granted actions for that role+category
   - Roles with 0 actions in a category show a dash
   - Column headers use the existing `roleColors` map for visual distinction

### Modify: `src/pages/AdminDashboard.tsx`

Minimal changes:

1. Import the new `RolePermissionsSummary` component
2. Add a new `TabsTrigger` with value `"permissions"` labeled "Permissions" with a `Shield` icon
3. Add a corresponding `TabsContent` rendering `<RolePermissionsSummary />`

### Data Flow

```text
AdminDashboard (Tabs)
  |-- TabsTrigger "permissions"
  |-- TabsContent
       |-- RolePermissionsSummary
            |-- Fetches action_permissions + system_actions via Supabase client
            |-- Groups by role -> category -> actions
            |-- Renders detail view or matrix view
```

### No Database Changes Required

All data already exists in `action_permissions` and `system_actions` tables. The existing RLS policy "All authenticated users can view permissions" on `action_permissions` (SELECT with `true` expression) means any authenticated admin can read this data. The `system_actions` table is also readable.

### Existing Patterns Followed

- Uses the same `Card`, `Badge`, `Accordion`, `Select`, `Table`, `Tabs`, `ScrollArea` components already imported throughout the dashboard
- Follows the same data-fetching pattern with `supabase.from(...).select(...)` used in `AdminActivityHistory` and `UserProfileEditor`
- Uses the same `roleColors` map from `UserProfileEditor` for visual consistency
- Uses the same `formatRole` helper for displaying role names

### Accessibility and UX

- Category accordions default to collapsed for clean initial view
- Scope badges use distinct colors for quick scanning
- Dangerous actions highlighted with a red warning icon
- Loading skeleton shown during data fetch
- "No permissions" empty state for roles with zero grants

