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
