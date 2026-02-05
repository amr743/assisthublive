import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { authenticateRequest, authorizeRole, ADMIN_ROLES } from "../_shared/auth.ts";
import { getAdminClient, logAdminOperation } from "../_shared/admin-service.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

interface SyncResult {
  email: string;
  userId: string;
  profileCreated: boolean;
  roleCreated: boolean;
  error?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Sync orphan users request received');

    // AUTHENTICATION CHECK
    const auth = await authenticateRequest(req);
    if (auth.error) {
      console.error('Authentication failed:', auth.error);
      return new Response(
        JSON.stringify({ success: false, message: auth.error }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // AUTHORIZATION CHECK - Require admin role
    const { authorized, role } = await authorizeRole(auth.supabaseClient, auth.user!.id, ADMIN_ROLES);
    
    if (!authorized) {
      console.error('Unauthorized sync attempt by user:', auth.user?.id, 'role:', role);
      return new Response(
        JSON.stringify({ success: false, message: `Admin access required. Your current role: ${role || 'none'}` }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get admin client
    const { client: supabaseAdmin, error: adminError } = getAdminClient();
    
    if (adminError || !supabaseAdmin) {
      console.error('Failed to initialize admin client:', adminError);
      return new Response(
        JSON.stringify({ success: false, message: 'Admin service unavailable' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    logAdminOperation('sync_orphan_users', auth.user!.id, {});

    // Step 1: Get all auth users
    console.log('Fetching all auth users...');
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.listUsers();
    
    if (authError) {
      console.error('Error listing auth users:', authError);
      throw authError;
    }

    const authUsers = authData?.users || [];
    console.log(`Found ${authUsers.length} auth users`);

    // Step 2: Get all existing profiles
    console.log('Fetching existing profiles...');
    const { data: profiles, error: profilesError } = await supabaseAdmin
      .from('profiles')
      .select('user_id');

    if (profilesError) {
      console.error('Error fetching profiles:', profilesError);
      throw profilesError;
    }

    const existingProfileUserIds = new Set(profiles?.map(p => p.user_id) || []);
    console.log(`Found ${existingProfileUserIds.size} existing profiles`);

    // Step 3: Get all existing roles
    console.log('Fetching existing user roles...');
    const { data: roles, error: rolesError } = await supabaseAdmin
      .from('user_roles')
      .select('user_id');

    if (rolesError) {
      console.error('Error fetching user roles:', rolesError);
      throw rolesError;
    }

    const existingRoleUserIds = new Set(roles?.map(r => r.user_id) || []);
    console.log(`Found ${existingRoleUserIds.size} existing user roles`);

    // Step 4: Find orphan users (auth users without profiles)
    const orphanUsers = authUsers.filter(u => !existingProfileUserIds.has(u.id));
    console.log(`Found ${orphanUsers.length} orphan users to sync`);

    if (orphanUsers.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          message: 'No orphan users found - all users have profiles',
          synced: 0,
          users: []
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Step 5: Create profiles and roles for orphan users
    const results: SyncResult[] = [];

    for (const user of orphanUsers) {
      const result: SyncResult = {
        email: user.email || 'unknown',
        userId: user.id,
        profileCreated: false,
        roleCreated: false
      };

      try {
        // Extract metadata
        const userName = user.user_metadata?.name || 
                        user.user_metadata?.full_name || 
                        user.email?.split('@')[0] || 
                        'Unknown User';
        const crmName = user.user_metadata?.crm_name || 
                       `USER-${user.id.substring(0, 8).toUpperCase()}`;

        console.log(`Syncing orphan user: ${user.email} (${user.id})`);

        // Create profile
        const { error: profileError } = await supabaseAdmin
          .from('profiles')
          .insert({
            user_id: user.id,
            name: userName,
            email: user.email || `${user.id}@placeholder.local`,
            crm_name: crmName,
            gmail_email: user.email,
            must_reset_password: true,
            is_active: true
          });

        if (profileError) {
          if (profileError.code === '23505') {
            // Duplicate - profile already exists (race condition)
            result.profileCreated = true;
            console.log(`Profile already exists for ${user.email}`);
          } else {
            result.error = `Profile: ${profileError.message}`;
            console.error(`Error creating profile for ${user.email}:`, profileError);
          }
        } else {
          result.profileCreated = true;
          console.log(`Profile created for ${user.email}`);
        }

        // Create role if missing
        if (!existingRoleUserIds.has(user.id)) {
          const { error: roleError } = await supabaseAdmin
            .from('user_roles')
            .insert({
              user_id: user.id,
              role: 'agent' // Default role for synced users
            });

          if (roleError) {
            if (roleError.code === '23505') {
              // Duplicate - role already exists
              result.roleCreated = true;
              console.log(`Role already exists for ${user.email}`);
            } else {
              result.error = (result.error ? result.error + '; ' : '') + `Role: ${roleError.message}`;
              console.error(`Error creating role for ${user.email}:`, roleError);
            }
          } else {
            result.roleCreated = true;
            console.log(`Role created for ${user.email}`);
          }
        } else {
          result.roleCreated = true; // Already existed
        }

      } catch (err) {
        result.error = err instanceof Error ? err.message : 'Unknown error';
        console.error(`Error syncing user ${user.email}:`, err);
      }

      results.push(result);
    }

    // Log audit entry
    const successCount = results.filter(r => r.profileCreated && r.roleCreated).length;
    const { error: auditError } = await supabaseAdmin
      .from('admin_audit_log')
      .insert({
        admin_id: auth.user!.id,
        action_type: 'sync_orphan_users',
        target_type: 'system',
        target_details: {
          total_auth_users: authUsers.length,
          orphan_users_found: orphanUsers.length,
          successfully_synced: successCount,
          results: results.map(r => ({
            email: r.email,
            profileCreated: r.profileCreated,
            roleCreated: r.roleCreated,
            error: r.error
          }))
        }
      });

    if (auditError) {
      console.error('Audit log error:', auditError);
    }

    console.log(`Sync completed: ${successCount}/${orphanUsers.length} users synced successfully`);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Synced ${successCount} orphan user(s)`,
        synced: successCount,
        total: orphanUsers.length,
        users: results
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Sync orphan users error:', error);
    const message = error instanceof Error ? error.message : 'Failed to sync orphan users';
    return new Response(
      JSON.stringify({ success: false, message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
