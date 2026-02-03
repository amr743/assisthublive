import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { compareSync } from "https://deno.land/x/bcrypt@v0.4.1/mod.ts";
import { getAdminClient, logAdminOperation } from "../_shared/admin-service.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Generate a cryptographically secure random password
function generateSecurePassword(length: number = 32): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => chars[byte % chars.length]).join('');
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { adminKey } = await req.json();

    if (!adminKey) {
      return new Response(
        JSON.stringify({ success: false, message: 'Admin key is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get admin client using admin service token (ghhhh with fallback)
    const { client: supabaseAdmin, error: adminError, tokenSource } = getAdminClient();
    
    if (adminError || !supabaseAdmin) {
      console.error('Failed to initialize admin client:', adminError);
      return new Response(
        JSON.stringify({ success: false, message: 'Authentication service error' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    logAdminOperation('admin_key_login_attempt', null, { tokenSource });

    // Fetch active admin keys from database (including linked_user_id)
    const { data: adminKeys, error: fetchError } = await supabaseAdmin
      .from('admin_keys')
      .select('id, key_hash, linked_user_id')
      .eq('is_active', true);

    if (fetchError) {
      console.error('Error fetching admin keys:', fetchError);
      return new Response(
        JSON.stringify({ success: false, message: 'Authentication service error' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!adminKeys || adminKeys.length === 0) {
      console.log('No active admin keys configured');
      return new Response(
        JSON.stringify({ success: false, message: 'Admin access not configured' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify the provided key against stored hashes
    let matchedKey: { id: string; linked_user_id: string | null } | null = null;
    for (const key of adminKeys) {
      try {
        const isMatch = compareSync(adminKey, key.key_hash);
        if (isMatch) {
          matchedKey = { id: key.id, linked_user_id: key.linked_user_id };
          break;
        }
      } catch (hashError) {
        console.error('Hash comparison error:', hashError);
        continue;
      }
    }

    if (!matchedKey) {
      console.log('Invalid admin key attempt at:', new Date().toISOString());
      return new Response(
        JSON.stringify({ success: false, message: 'Invalid admin key' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Update last_used_at for the matched key
    await supabaseAdmin
      .from('admin_keys')
      .update({ last_used_at: new Date().toISOString() })
      .eq('id', matchedKey.id);

    // Generate a secure one-time password for this session
    const oneTimePassword = generateSecurePassword();
    
    let adminUser: { id: string; email?: string } | null = null;
    let adminEmail: string;

    // Check if this key is linked to a specific user
    if (matchedKey.linked_user_id) {
      // Get the linked user's details
      const { data: userData, error: userError } = await supabaseAdmin.auth.admin.getUserById(
        matchedKey.linked_user_id
      );

      if (userError || !userData?.user) {
        console.error('Error fetching linked user:', userError);
        return new Response(
          JSON.stringify({ success: false, message: 'Linked admin user not found' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      adminUser = userData.user;
      adminEmail = adminUser.email!;

      // Update the linked user's password
      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
        adminUser.id,
        { password: oneTimePassword }
      );

      if (updateError) {
        console.error('Error updating admin password:', updateError);
        return new Response(
          JSON.stringify({ success: false, message: 'Failed to prepare admin login' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Get admin name from profile for logging
      const { data: profileData } = await supabaseAdmin
        .from('profiles')
        .select('name, crm_name')
        .eq('user_id', adminUser.id)
        .single();

      console.log('Admin key login successful for:', profileData?.name || adminEmail, 'at:', new Date().toISOString());

    } else {
      // Legacy fallback: No linked user, create/use generic admin (should not happen after migration)
      console.warn('Admin key without linked user used - this is deprecated');
      
      adminEmail = 'admin@51talk-quality.system';
      
      const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
      adminUser = existingUsers?.users?.find(u => u.email === adminEmail) || null;

      if (!adminUser) {
        // Create generic admin user
        const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
          email: adminEmail,
          password: oneTimePassword,
          email_confirm: true,
          user_metadata: { name: 'System Admin' }
        });

        if (createError) {
          console.error('Error creating admin user:', createError);
          throw createError;
        }

        adminUser = newUser?.user || null;

        if (adminUser) {
          await supabaseAdmin.from('user_roles').upsert({
            user_id: adminUser.id,
            role: 'admin'
          });
        }
      } else {
        // Update password for existing generic admin
        const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
          adminUser.id,
          { password: oneTimePassword }
        );

        if (updateError) {
          console.error('Error updating admin password:', updateError);
          throw updateError;
        }
      }

      console.log('Legacy admin key login at:', new Date().toISOString());
    }

    if (!adminUser) {
      return new Response(
        JSON.stringify({ success: false, message: 'Failed to authenticate admin' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Return credentials for one-time use
    return new Response(
      JSON.stringify({
        success: true,
        email: adminEmail,
        tempToken: oneTimePassword,
        message: 'Admin authentication successful'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Admin key login error:', error);
    const message = error instanceof Error ? error.message : 'Authentication failed';
    return new Response(
      JSON.stringify({ success: false, message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
