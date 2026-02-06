import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";

export interface AuthResult {
  user: { id: string; email?: string } | null;
  error: string | null;
  supabaseClient: any | null;
}

export interface AuthConfig {
  requireAuth?: boolean;
  allowedRoles?: string[];
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

/**
 * Get admin client for role lookups (bypasses RLS)
 */
function getAdminClientForRoles() {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('ghhhh') ?? '';
  
  if (!serviceRoleKey) {
    return null;
  }
  
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}

/**
 * Authenticates the request and returns user info
 */
export async function authenticateRequest(req: Request): Promise<AuthResult> {
  const authHeader = req.headers.get('Authorization');
  
  if (!authHeader) {
    return { user: null, error: 'Authentication required', supabaseClient: null };
  }

  const supabaseClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? ''
  );

  const token = authHeader.replace('Bearer ', '');
  const { data: { user }, error: authError } = await supabaseClient.auth.getUser(token);

  if (authError || !user) {
    return { user: null, error: 'Invalid or expired token', supabaseClient: null };
  }

  return { user: { id: user.id, email: user.email }, error: null, supabaseClient };
}

/**
 * Get user's role from user_roles table using admin client to bypass RLS
 */
export async function getUserRole(supabaseClient: any, userId: string): Promise<string | null> {
  // Use admin client to bypass RLS policies
  const adminClient = getAdminClientForRoles();
  const client = adminClient || supabaseClient;
  
  const { data: roleData, error } = await client
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .single();

  if (error || !roleData) {
    console.log('getUserRole error:', error?.message, 'userId:', userId);
    return null;
  }

  return (roleData as any).role;
}

/**
 * Check if user has one of the allowed roles
 */
export async function authorizeRole(
  supabaseClient: any,
  userId: string,
  allowedRoles: string[]
): Promise<{ authorized: boolean; role: string | null }> {
  const role = await getUserRole(supabaseClient, userId);
  
  if (!role) {
    return { authorized: false, role: null };
  }

  return { authorized: allowedRoles.includes(role), role };
}

/**
 * Helper to create error response
 */
export function authErrorResponse(message: string, status: number = 401): Response {
  return new Response(
    JSON.stringify({ error: message }),
    { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
}

/**
 * Management roles that have elevated access
 */
export const MANAGEMENT_ROLES = [
  'admin',
  'business_line_manager',
  'operation_manager',
  'team_leader',
  'quality',
  'lnd_management'
];

/**
 * Roles that can create/manage users
 */
export const ADMIN_ROLES = ['admin'];

/**
 * Roles with coach/trainer access
 */
export const COACHING_ROLES = [
  'admin',
  'business_line_manager',
  'operation_manager',
  'team_leader',
  'coach',
  'trainer',
  'quality'
];

/**
 * Authorize a specific action using the action permission system
 * This checks against the system_actions and action_permissions tables
 */
export async function authorizeAction(
  supabaseClient: any,
  userId: string,
  actionCode: string,
  targetId?: string
): Promise<{ 
  allowed: boolean; 
  scope: string | null; 
  reason: string;
  requiresConfirmation: boolean;
  isDangerous: boolean;
}> {
  try {
    const { data, error } = await supabaseClient
      .rpc('can_perform_action', {
        _user_id: userId,
        _action_code: actionCode,
        _target_id: targetId || null
      })
      .single();

    if (error) {
      console.error('authorizeAction error:', error);
      return { 
        allowed: false, 
        scope: null, 
        reason: error.message || 'Permission check failed',
        requiresConfirmation: false,
        isDangerous: false
      };
    }

    if (!data) {
      return { 
        allowed: false, 
        scope: null, 
        reason: 'No permission data returned',
        requiresConfirmation: false,
        isDangerous: false
      };
    }

    return { 
      allowed: data.allowed ?? false, 
      scope: data.scope_type ?? null, 
      reason: data.reason ?? 'Unknown',
      requiresConfirmation: data.requires_confirmation ?? false,
      isDangerous: data.is_dangerous ?? false
    };
  } catch (err) {
    console.error('authorizeAction exception:', err);
    return { 
      allowed: false, 
      scope: null, 
      reason: err instanceof Error ? err.message : 'Unknown error',
      requiresConfirmation: false,
      isDangerous: false
    };
  }
}

/**
 * Get all action permissions for a user (batch operation)
 */
export async function getUserActionPermissions(
  supabaseClient: any,
  userId: string
): Promise<Array<{
  action_code: string;
  action_name: string;
  category: string;
  allowed: boolean;
  scope_type: string | null;
  requires_confirmation: boolean;
  is_dangerous: boolean;
}>> {
  try {
    const { data, error } = await supabaseClient
      .rpc('get_user_action_permissions', { _user_id: userId });

    if (error) {
      console.error('getUserActionPermissions error:', error);
      return [];
    }

    return data ?? [];
  } catch (err) {
    console.error('getUserActionPermissions exception:', err);
    return [];
  }
}
