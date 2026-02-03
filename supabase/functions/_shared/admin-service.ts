import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

/**
 * Admin Service Module
 * Provides elevated admin operations using the ghhhh service token
 * with fallback to SUPABASE_SERVICE_ROLE_KEY
 */

export interface AdminServiceResult {
  client: SupabaseClient | null;
  error: string | null;
  tokenSource: 'ghhhh' | 'service_role' | null;
}

/**
 * Get the admin service token with fallback logic
 */
function getAdminToken(): { token: string | null; source: 'ghhhh' | 'service_role' | null } {
  // Primary: Use ghhhh admin service token
  const adminToken = Deno.env.get('ghhhh');
  if (adminToken && adminToken.trim() !== '') {
    return { token: adminToken, source: 'ghhhh' };
  }
  
  // Fallback: Use standard service role key
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (serviceRoleKey && serviceRoleKey.trim() !== '') {
    return { token: serviceRoleKey, source: 'service_role' };
  }
  
  return { token: null, source: null };
}

/**
 * Creates an authenticated Supabase admin client using the admin service token
 * Falls back to SUPABASE_SERVICE_ROLE_KEY if ghhhh is not available
 */
export function getAdminClient(): AdminServiceResult {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  
  if (!supabaseUrl) {
    return { client: null, error: 'SUPABASE_URL is not configured', tokenSource: null };
  }
  
  const { token, source } = getAdminToken();
  
  if (!token) {
    return { 
      client: null, 
      error: 'No admin service token available (neither ghhhh nor SUPABASE_SERVICE_ROLE_KEY)', 
      tokenSource: null 
    };
  }
  
  try {
    const client = createClient(supabaseUrl, token, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
    
    console.log(`Admin client initialized using ${source} token`);
    
    return { client, error: null, tokenSource: source };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create admin client';
    return { client: null, error: message, tokenSource: null };
  }
}

/**
 * Validates the admin token by attempting a simple operation
 */
export async function validateAdminToken(): Promise<{ valid: boolean; error: string | null; source: 'ghhhh' | 'service_role' | null }> {
  const { client, error, tokenSource } = getAdminClient();
  
  if (error || !client) {
    return { valid: false, error: error || 'No admin client available', source: null };
  }
  
  try {
    // Attempt to list users to validate the token has admin privileges
    const { error: listError } = await client.auth.admin.listUsers({ page: 1, perPage: 1 });
    
    if (listError) {
      return { valid: false, error: `Token validation failed: ${listError.message}`, source: tokenSource };
    }
    
    return { valid: true, error: null, source: tokenSource };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Token validation failed';
    return { valid: false, error: message, source: tokenSource };
  }
}

/**
 * Execute an operation with admin privileges
 * Provides consistent error handling and logging
 */
export async function withAdminPrivileges<T>(
  operation: (client: SupabaseClient) => Promise<T>,
  operationName: string
): Promise<{ success: boolean; data: T | null; error: string | null }> {
  const { client, error, tokenSource } = getAdminClient();
  
  if (error || !client) {
    console.error(`Admin operation '${operationName}' failed: ${error}`);
    return { success: false, data: null, error: error || 'No admin client available' };
  }
  
  try {
    console.log(`Executing admin operation '${operationName}' using ${tokenSource} token`);
    const data = await operation(client);
    console.log(`Admin operation '${operationName}' completed successfully`);
    return { success: true, data, error: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : `Operation '${operationName}' failed`;
    console.error(`Admin operation '${operationName}' error:`, message);
    return { success: false, data: null, error: message };
  }
}

/**
 * Log admin service usage for audit purposes
 */
export function logAdminOperation(
  operationName: string, 
  userId: string | null, 
  details?: Record<string, unknown>
): void {
  const { source } = getAdminToken();
  
  console.log(JSON.stringify({
    type: 'admin_operation',
    operation: operationName,
    tokenSource: source,
    userId,
    timestamp: new Date().toISOString(),
    ...details
  }));
}
