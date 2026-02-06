import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export interface ActionPermission {
  action_code: string;
  action_name: string;
  category: string;
  allowed: boolean;
  scope_type: string | null;
  requires_confirmation: boolean;
  is_dangerous: boolean;
}

interface ActionAccessState {
  permissions: Record<string, ActionPermission>;
  loading: boolean;
  error: string | null;
}

/**
 * Hook to check if the current user can perform specific actions.
 * 
 * @param actionCodes - Array of action codes to check (e.g., ['user.create', 'team.add_member'])
 * @returns Object with permissions, loading state, and helper functions
 * 
 * @example
 * ```tsx
 * const { canDo, getPermission, loading } = useActionAccess(['user.create', 'user.delete']);
 * 
 * if (canDo('user.create')) {
 *   // Show create button
 * }
 * 
 * const deletePermission = getPermission('user.delete');
 * if (deletePermission?.is_dangerous) {
 *   // Show warning dialog
 * }
 * ```
 */
export function useActionAccess(actionCodes: string[] = []) {
  const { user } = useAuth();
  const [state, setState] = useState<ActionAccessState>({
    permissions: {},
    loading: true,
    error: null
  });

  // Memoize action codes to prevent infinite re-renders
  const memoizedActionCodes = useMemo(() => actionCodes.sort().join(','), [actionCodes]);

  useEffect(() => {
    if (!user) {
      setState({ permissions: {}, loading: false, error: null });
      return;
    }

    const fetchPermissions = async () => {
      setState(prev => ({ ...prev, loading: true, error: null }));

      try {
        // Use the batch RPC to get all permissions at once
        const { data, error } = await supabase
          .rpc('get_user_action_permissions', { _user_id: user.id });

        if (error) {
          console.error('Error fetching action permissions:', error);
          setState(prev => ({ ...prev, loading: false, error: error.message }));
          return;
        }

        // Convert to a lookup map
        const permissionsMap: Record<string, ActionPermission> = {};
        
        if (data) {
          // Filter to only requested action codes if specified
          const relevantPermissions = actionCodes.length > 0
            ? data.filter((p: ActionPermission) => actionCodes.includes(p.action_code))
            : data;

          relevantPermissions.forEach((p: ActionPermission) => {
            permissionsMap[p.action_code] = p;
          });
        }

        setState({
          permissions: permissionsMap,
          loading: false,
          error: null
        });
      } catch (err) {
        console.error('Error in useActionAccess:', err);
        setState(prev => ({
          ...prev,
          loading: false,
          error: err instanceof Error ? err.message : 'Unknown error'
        }));
      }
    };

    fetchPermissions();
  }, [user?.id, memoizedActionCodes]);

  /**
   * Check if user can perform a specific action
   */
  const canDo = useCallback((actionCode: string): boolean => {
    return state.permissions[actionCode]?.allowed ?? false;
  }, [state.permissions]);

  /**
   * Get full permission details for an action
   */
  const getPermission = useCallback((actionCode: string): ActionPermission | null => {
    return state.permissions[actionCode] ?? null;
  }, [state.permissions]);

  /**
   * Get the scope type for an action (all, team, small_team, self, business_unit)
   */
  const getScope = useCallback((actionCode: string): string | null => {
    return state.permissions[actionCode]?.scope_type ?? null;
  }, [state.permissions]);

  /**
   * Check if action requires confirmation dialog
   */
  const requiresConfirmation = useCallback((actionCode: string): boolean => {
    return state.permissions[actionCode]?.requires_confirmation ?? false;
  }, [state.permissions]);

  /**
   * Check if action is marked as dangerous
   */
  const isDangerous = useCallback((actionCode: string): boolean => {
    return state.permissions[actionCode]?.is_dangerous ?? false;
  }, [state.permissions]);

  /**
   * Get all permissions for a specific category
   */
  const getByCategory = useCallback((category: string): ActionPermission[] => {
    return Object.values(state.permissions).filter(p => p.category === category);
  }, [state.permissions]);

  return {
    permissions: state.permissions,
    loading: state.loading,
    error: state.error,
    canDo,
    getPermission,
    getScope,
    requiresConfirmation,
    isDangerous,
    getByCategory
  };
}

/**
 * Hook to check a single action permission
 * More efficient when you only need to check one action
 */
export function useCanPerformAction(actionCode: string) {
  const { user } = useAuth();
  const [state, setState] = useState<{
    allowed: boolean;
    scope: string | null;
    requiresConfirmation: boolean;
    isDangerous: boolean;
    loading: boolean;
    error: string | null;
  }>({
    allowed: false,
    scope: null,
    requiresConfirmation: false,
    isDangerous: false,
    loading: true,
    error: null
  });

  useEffect(() => {
    if (!user || !actionCode) {
      setState(prev => ({ ...prev, loading: false }));
      return;
    }

    const checkPermission = async () => {
      setState(prev => ({ ...prev, loading: true }));

      try {
        const { data, error } = await supabase
          .rpc('can_perform_action', {
            _user_id: user.id,
            _action_code: actionCode
          })
          .single();

        if (error) {
          console.error('Error checking action permission:', error);
          setState(prev => ({
            ...prev,
            loading: false,
            error: error.message
          }));
          return;
        }

        setState({
          allowed: data?.allowed ?? false,
          scope: data?.scope_type ?? null,
          requiresConfirmation: data?.requires_confirmation ?? false,
          isDangerous: data?.is_dangerous ?? false,
          loading: false,
          error: null
        });
      } catch (err) {
        console.error('Error in useCanPerformAction:', err);
        setState(prev => ({
          ...prev,
          loading: false,
          error: err instanceof Error ? err.message : 'Unknown error'
        }));
      }
    };

    checkPermission();
  }, [user?.id, actionCode]);

  return state;
}

// Common action code constants for type safety
export const ActionCodes = {
  // User Management
  USER_CREATE: 'user.create',
  USER_VIEW: 'user.view',
  USER_UPDATE_PROFILE: 'user.update_profile',
  USER_UPDATE_ROLE: 'user.update_role',
  USER_DEACTIVATE: 'user.deactivate',
  USER_DELETE: 'user.delete',
  USER_RESET_PASSWORD: 'user.reset_password',

  // Team Management
  TEAM_CREATE: 'team.create',
  TEAM_VIEW: 'team.view',
  TEAM_ADD_MEMBER: 'team.add_member',
  TEAM_REMOVE_MEMBER: 'team.remove_member',
  TEAM_SET_LEADER: 'team.set_leader',
  TEAM_DELETE: 'team.delete',

  // Call Management
  CALL_START: 'call.start',
  CALL_END: 'call.end',
  CALL_VIEW: 'call.view',
  CALL_TRANSCRIBE: 'call.transcribe',

  // Audit Management
  AUDIT_CREATE: 'audit.create',
  AUDIT_SUBMIT: 'audit.submit',
  AUDIT_VIEW: 'audit.view',

  // Metrics Management
  METRICS_IMPORT: 'metrics.import',
  METRICS_EXPORT: 'metrics.export',
  METRICS_VIEW_ALL: 'metrics.view_all',
  METRICS_VIEW_TEAM: 'metrics.view_team',
  METRICS_VIEW_OWN: 'metrics.view_own',

  // Coaching Management
  COACHING_CREATE_TICKET: 'coaching.create_ticket',
  COACHING_COMPLETE_TICKET: 'coaching.complete_ticket',
  COACHING_VIEW_ALL: 'coaching.view_all',
  COACHING_VIEW_TEAM: 'coaching.view_team',

  // Knowledge Base
  KNOWLEDGE_CREATE: 'knowledge.create',
  KNOWLEDGE_EDIT: 'knowledge.edit',
  KNOWLEDGE_DELETE: 'knowledge.delete',
  KNOWLEDGE_PUBLISH: 'knowledge.publish',

  // System Admin
  SYSTEM_VIEW_LOGS: 'system.view_logs',
  SYSTEM_MANAGE_SETTINGS: 'system.manage_settings',
  SYSTEM_BACKUP_DATA: 'system.backup_data',
  SYSTEM_SYNC_DATA: 'system.sync_data',
  SYSTEM_VIEW_BACKEND: 'system.view_backend',

  // Planner
  PLANNER_CREATE_PLAN: 'planner.create_plan',
  PLANNER_VIEW_PLAN: 'planner.view_plan',
  PLANNER_GENERATE_AI: 'planner.generate_ai',

  // Customer Management
  CUSTOMER_CREATE: 'customer.create',
  CUSTOMER_VIEW: 'customer.view',
  CUSTOMER_UPDATE: 'customer.update',
  CUSTOMER_ADD_REMARK: 'customer.add_remark',

  // Announcements
  ANNOUNCEMENT_CREATE: 'announcement.create',
  ANNOUNCEMENT_EDIT: 'announcement.edit',
  ANNOUNCEMENT_DELETE: 'announcement.delete',

  // Credentials Management
  CREDENTIALS_CREATE: 'credentials.create',
  CREDENTIALS_RESET_PASSWORD: 'credentials.reset_password',
  CREDENTIALS_REVOKE: 'credentials.revoke',
  CREDENTIALS_REACTIVATE: 'credentials.reactivate',
  CREDENTIALS_VIEW_LOGS: 'credentials.view_logs',
  CREDENTIALS_BULK_CREATE: 'credentials.bulk_create',
  CREDENTIALS_APPROVE_RESET: 'credentials.approve_reset',
} as const;

export type ActionCode = typeof ActionCodes[keyof typeof ActionCodes];
