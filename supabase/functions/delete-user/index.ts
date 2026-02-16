import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Create admin client
function createAdminClient() {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const adminToken = Deno.env.get('ghhhh');
  
  if (!supabaseUrl) {
    return { client: null, error: 'SUPABASE_URL not set' };
  }
  
  const token = serviceRoleKey || adminToken;
  if (!token || token.length < 10) {
    return { client: null, error: 'No valid admin token available' };
  }
  
  try {
    const client = createClient(supabaseUrl, token, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
    return { client, error: null };
  } catch (err) {
    return { client: null, error: String(err) };
  }
}

// Get user role from JWT
async function getUserRole(supabaseAdmin: any, authHeader: string | null): Promise<{ userId: string | null; role: string | null }> {
  if (!authHeader) return { userId: null, role: null };
  
  const token = authHeader.replace('Bearer ', '');
  const { data: { user } } = await supabaseAdmin.auth.getUser(token);
  
  if (!user) return { userId: null, role: null };
  
  const { data: roleData } = await supabaseAdmin
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .single();
  
  return { userId: user.id, role: (roleData as { role: string } | null)?.role || null };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { targetUserId } = await req.json();

    if (!targetUserId) {
      return new Response(
        JSON.stringify({ success: false, message: 'Target user ID required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get admin client
    const { client: supabaseAdmin, error: adminError } = createAdminClient();
    
    if (adminError || !supabaseAdmin) {
      console.error('Failed to initialize admin client:', adminError);
      return new Response(
        JSON.stringify({ success: false, message: 'Admin service unavailable' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify caller is admin
    const authHeader = req.headers.get('authorization');
    const { userId: adminUserId, role: callerRole } = await getUserRole(supabaseAdmin, authHeader);

    if (callerRole !== 'admin') {
      return new Response(
        JSON.stringify({ success: false, message: 'Only admins can delete users' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Prevent self-deletion
    if (adminUserId === targetUserId) {
      return new Response(
        JSON.stringify({ success: false, message: 'Cannot delete your own account' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get target user info before deletion for audit log
    const { data: targetProfile } = await supabaseAdmin
      .from('profiles')
      .select('name, email, crm_name, position')
      .eq('user_id', targetUserId)
      .single();

    const { data: targetRole } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', targetUserId)
      .single();

    if (!targetProfile) {
      return new Response(
        JSON.stringify({ success: false, message: 'Target user not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Delete from user_roles first (due to foreign key constraints)
    const { error: roleDeleteError } = await supabaseAdmin
      .from('user_roles')
      .delete()
      .eq('user_id', targetUserId);

    if (roleDeleteError) {
      console.error('Failed to delete user role:', roleDeleteError);
    }

    // Delete from profiles
    const { error: profileDeleteError } = await supabaseAdmin
      .from('profiles')
      .delete()
      .eq('user_id', targetUserId);

    if (profileDeleteError) {
      console.error('Failed to delete profile:', profileDeleteError);
    }

    // Delete from Supabase Auth
    const { error: authDeleteError } = await supabaseAdmin.auth.admin.deleteUser(targetUserId);

    if (authDeleteError) {
      console.error('Failed to delete auth user:', authDeleteError);
      return new Response(
        JSON.stringify({ success: false, message: 'Failed to delete user: ' + authDeleteError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Log to admin audit log
    if (adminUserId) {
      await supabaseAdmin
        .from('admin_audit_log')
        .insert({
          admin_id: adminUserId,
          action_type: 'delete_user',
          target_type: 'user',
          target_id: targetUserId,
          target_details: {
            deleted_user_email: targetProfile.email,
            deleted_user_name: targetProfile.name,
            deleted_user_crm: targetProfile.crm_name,
            deleted_user_role: targetRole?.role || 'unknown',
            deleted_user_position: targetProfile.position
          }
        });

      // Log to credential_logs for consistency with Credentials OS
      await supabaseAdmin
        .from('credential_logs')
        .insert({
          user_id: targetUserId,
          action_type: 'delete',
          performed_by: adminUserId,
          target_email: targetProfile.email,
          target_crm_name: targetProfile.crm_name,
          target_role: targetRole?.role || 'unknown',
          details: {
            deleted_user_name: targetProfile.name,
            deleted_user_position: targetProfile.position,
            reason: 'Admin deleted user account'
          }
        });
    }

    console.log(`User deleted: ${targetProfile.email} by admin ${adminUserId} at ${new Date().toISOString()}`);

    return new Response(
      JSON.stringify({
        success: true,
        message: `User ${targetProfile.name} (${targetProfile.crm_name || targetProfile.email}) has been deleted`,
        deletedUser: {
          name: targetProfile.name,
          email: targetProfile.email,
          crmName: targetProfile.crm_name
        }
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Delete user error:', error);
    const message = error instanceof Error ? error.message : 'Failed to delete user';
    return new Response(
      JSON.stringify({ success: false, message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
