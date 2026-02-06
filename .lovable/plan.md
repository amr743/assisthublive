
# Backend Action Permission Operating System

## Overview

Build a centralized backend system that controls which actions each role can perform. This "operating system" layer will:
- Define all system actions in a database registry
- Map actions to roles with granular permissions
- Validate permissions before any action executes
- Sync permissions to the frontend to show/hide buttons dynamically

---

## Current State Analysis

### What Exists
- **Tab permissions**: Hardcoded in `AppSidebar.tsx` (frontend only)
- **RLS policies**: Control data access at database level
- **Audit logging**: Actions are logged after execution (`admin_audit_log`)
- **Role checks**: Edge functions use `authorizeRole()` from `_shared/auth.ts`

### Gap Identified
No centralized action permission system that:
1. Pre-validates actions before execution
2. Provides a single source of truth for permissions
3. Allows dynamic permission changes without code deployment
4. Syncs permissions to frontend UI

---

## Architecture

```text
┌──────────────────────────────────────────────────────────────────────────┐
│                    ACTION PERMISSION OPERATING SYSTEM                     │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌─────────────────────┐     ┌─────────────────────┐                    │
│  │   system_actions    │────▶│ action_permissions  │                    │
│  │   (action registry) │     │ (role-action map)   │                    │
│  └─────────────────────┘     └─────────────────────┘                    │
│           │                            │                                 │
│           ▼                            ▼                                 │
│  ┌──────────────────────────────────────────────────┐                   │
│  │           can_perform_action() RPC               │                   │
│  │   (validates user + role + action permissions)   │                   │
│  └──────────────────────────────────────────────────┘                   │
│           │                            │                                 │
│           ▼                            ▼                                 │
│  ┌─────────────────────┐     ┌─────────────────────┐                    │
│  │  Edge Functions     │     │    Frontend Hook    │                    │
│  │  (call RPC before   │     │   useActionAccess() │                    │
│  │   executing action) │     │ (show/hide buttons) │                    │
│  └─────────────────────┘     └─────────────────────┘                    │
│                                        │                                 │
│                                        ▼                                 │
│                              ┌─────────────────────┐                    │
│                              │   Button/Action UI  │                    │
│                              │  (enabled/disabled) │                    │
│                              └─────────────────────┘                    │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## Database Schema

### Table 1: system_actions (Action Registry)

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| action_code | text | Unique identifier (e.g., 'user.create', 'team.add_member') |
| action_name | text | Human-readable name |
| category | text | Grouping (user_management, team_management, metrics, etc.) |
| description | text | What this action does |
| requires_confirmation | boolean | Show confirmation dialog |
| is_dangerous | boolean | Destructive action warning |
| is_active | boolean | Can be disabled without removal |

### Table 2: action_permissions (Role-Action Map)

| Column | Type | Description |
|--------|------|-------------|
| id | uuid | Primary key |
| action_id | uuid | FK to system_actions |
| role | app_role | Which role has this permission |
| can_execute | boolean | Permission granted |
| scope_type | text | 'all', 'team', 'small_team', 'self' |
| conditions | jsonb | Additional conditions (e.g., time restrictions) |

---

## System Actions to Register

### User Management Actions
| Action Code | Allowed Roles |
|-------------|---------------|
| `user.create` | admin |
| `user.update_profile` | admin, business_line_manager, operation_manager, team_leader (scoped) |
| `user.update_role` | admin |
| `user.deactivate` | admin |
| `user.delete` | admin |
| `user.reset_password` | admin |

### Team Management Actions
| Action Code | Allowed Roles |
|-------------|---------------|
| `team.create` | admin, business_line_manager |
| `team.add_member` | admin, business_line_manager, team_leader (own team) |
| `team.remove_member` | admin, business_line_manager, team_leader (own team) |
| `team.set_leader` | admin, business_line_manager |
| `team.delete` | admin |

### Call & Audit Actions
| Action Code | Allowed Roles |
|-------------|---------------|
| `call.start` | All except realtime_analyst, reporting_team |
| `call.audit` | admin, business_line_manager, operation_manager, team_leader, quality, coach, trainer |
| `call.transcribe` | All active call users |
| `audit.submit` | Auditors (team_leader+) |
| `audit.approve` | Quality supervisors |

### Metrics Actions
| Action Code | Allowed Roles |
|-------------|---------------|
| `metrics.import` | admin, realtime_analyst, reporting_team |
| `metrics.export` | admin, business_line_manager, operation_manager, reporting_team |
| `metrics.view_all` | admin, business_line_manager, operation_manager |
| `metrics.view_team` | team_leader |
| `metrics.view_own` | All |

### Coaching Actions
| Action Code | Allowed Roles |
|-------------|---------------|
| `coaching.create_ticket` | admin, team_leader, quality, coach, trainer |
| `coaching.complete_ticket` | Assigned coach/trainer |
| `coaching.view_all` | admin, quality, lnd_management |

### System Actions
| Action Code | Allowed Roles |
|-------------|---------------|
| `system.view_logs` | admin |
| `system.manage_settings` | admin |
| `system.backup_data` | admin |
| `system.sync_data` | admin, realtime_analyst |

---

## Implementation

### Phase 1: Database Tables & Functions

**SQL Migration:**
```sql
-- Create action registry table
CREATE TABLE public.system_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action_code text UNIQUE NOT NULL,
  action_name text NOT NULL,
  category text NOT NULL,
  description text,
  requires_confirmation boolean DEFAULT false,
  is_dangerous boolean DEFAULT false,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Create action permissions table
CREATE TABLE public.action_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action_id uuid REFERENCES system_actions(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  can_execute boolean DEFAULT true,
  scope_type text DEFAULT 'all',
  conditions jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  UNIQUE(action_id, role)
);

-- Function to check if user can perform action
CREATE OR REPLACE FUNCTION public.can_perform_action(
  _user_id uuid,
  _action_code text,
  _target_id uuid DEFAULT NULL
)
RETURNS TABLE(
  allowed boolean,
  scope_type text,
  reason text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_role app_role;
  _permission RECORD;
  _action_active boolean;
BEGIN
  -- Get user's role
  SELECT role INTO _user_role 
  FROM user_roles 
  WHERE user_id = _user_id;
  
  IF _user_role IS NULL THEN
    RETURN QUERY SELECT false, NULL::text, 'User has no role assigned';
    RETURN;
  END IF;
  
  -- Check if action exists and is active
  SELECT sa.is_active INTO _action_active
  FROM system_actions sa
  WHERE sa.action_code = _action_code;
  
  IF _action_active IS NULL THEN
    RETURN QUERY SELECT false, NULL::text, 'Action not found';
    RETURN;
  END IF;
  
  IF NOT _action_active THEN
    RETURN QUERY SELECT false, NULL::text, 'Action is disabled';
    RETURN;
  END IF;
  
  -- Get permission for this role and action
  SELECT ap.* INTO _permission
  FROM action_permissions ap
  JOIN system_actions sa ON ap.action_id = sa.id
  WHERE sa.action_code = _action_code
    AND ap.role = _user_role
    AND ap.can_execute = true;
  
  IF _permission IS NULL THEN
    RETURN QUERY SELECT false, NULL::text, 
      format('Role %s does not have permission for action %s', _user_role, _action_code);
    RETURN;
  END IF;
  
  -- Return success with scope
  RETURN QUERY SELECT true, _permission.scope_type, 'Permission granted';
END;
$$;
```

### Phase 2: Edge Function Integration

**Updated _shared/auth.ts:**
```typescript
export async function authorizeAction(
  supabaseClient: any,
  userId: string,
  actionCode: string,
  targetId?: string
): Promise<{ allowed: boolean; scope: string | null; reason: string }> {
  const { data, error } = await supabaseClient
    .rpc('can_perform_action', {
      _user_id: userId,
      _action_code: actionCode,
      _target_id: targetId || null
    })
    .single();

  if (error || !data) {
    return { allowed: false, scope: null, reason: error?.message || 'Permission check failed' };
  }

  return { 
    allowed: data.allowed, 
    scope: data.scope_type, 
    reason: data.reason 
  };
}
```

### Phase 3: Frontend Hook

**New Hook: useActionAccess.ts**
```typescript
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

interface ActionAccess {
  allowed: boolean;
  scope: string | null;
  loading: boolean;
}

export function useActionAccess(actionCodes: string[]) {
  const { user } = useAuth();
  const [permissions, setPermissions] = useState<Record<string, ActionAccess>>({});

  useEffect(() => {
    if (!user) return;

    const checkPermissions = async () => {
      const results: Record<string, ActionAccess> = {};
      
      for (const code of actionCodes) {
        results[code] = { allowed: false, scope: null, loading: true };
      }
      setPermissions(results);

      const checks = await Promise.all(
        actionCodes.map(async (code) => {
          const { data } = await supabase.rpc('can_perform_action', {
            _user_id: user.id,
            _action_code: code
          }).single();
          return { code, data };
        })
      );

      const finalResults: Record<string, ActionAccess> = {};
      checks.forEach(({ code, data }) => {
        finalResults[code] = {
          allowed: data?.allowed ?? false,
          scope: data?.scope_type ?? null,
          loading: false
        };
      });
      setPermissions(finalResults);
    };

    checkPermissions();
  }, [user, actionCodes.join(',')]);

  const canDo = useCallback((actionCode: string) => {
    return permissions[actionCode]?.allowed ?? false;
  }, [permissions]);

  return { permissions, canDo };
}
```

### Phase 4: Component Integration

**Example: UserProfileEditor with Action Checks**
```typescript
export function UserProfileEditor() {
  const { canDo } = useActionAccess([
    'user.update_profile',
    'user.update_role',
    'user.deactivate'
  ]);

  // Button only shows if user can perform action
  return (
    <>
      {canDo('user.update_profile') && (
        <Button onClick={handleSaveUser}>
          <Save className="mr-2 h-4 w-4" />
          Save Changes
        </Button>
      )}
      
      {canDo('user.deactivate') && (
        <Button variant="destructive" onClick={handleDeactivate}>
          <Trash2 className="mr-2 h-4 w-4" />
          Deactivate
        </Button>
      )}
    </>
  );
}
```

---

## Files to Create/Modify

| File | Action | Purpose |
|------|--------|---------|
| Database Migration | Create | Add system_actions, action_permissions tables + RPC |
| `supabase/functions/_shared/auth.ts` | Modify | Add `authorizeAction()` function |
| `src/hooks/useActionAccess.ts` | Create | Frontend permission hook |
| `src/components/admin/UserProfileEditor.tsx` | Modify | Use action permissions |
| `src/components/role-overview/TeamProfileManager.tsx` | Modify | Use action permissions |
| Seed data | Create | Populate initial actions and permissions |

---

## Seed Data (Initial Actions)

The migration will include seed data for all 30+ system actions with their role mappings based on the access control matrix in your project memory.

---

## Benefits

1. **Single Source of Truth**: All permissions defined in database, not scattered in code
2. **Dynamic Updates**: Change permissions without code deployment
3. **Audit Trail**: Every action check is logged
4. **Frontend Sync**: Buttons automatically show/hide based on permissions
5. **Scope Control**: Differentiate between 'all', 'team', 'small_team', 'self' access
6. **Maintenance**: Easy to add new actions or modify existing permissions

---

## Testing Checklist

After implementation:
- [ ] Admin can see all action buttons
- [ ] Agent only sees self-service buttons
- [ ] Team Leader sees team-scoped actions
- [ ] Deactivated actions are hidden from all users
- [ ] Edge functions reject unauthorized action attempts
- [ ] Audit log captures all permission checks
