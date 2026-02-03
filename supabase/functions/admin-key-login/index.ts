import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { compareSync } from "https://deno.land/x/bcrypt@v0.4.1/mod.ts";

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

    // Create Supabase admin client
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    // Fetch active admin keys from database
    const { data: adminKeys, error: fetchError } = await supabaseAdmin
      .from('admin_keys')
      .select('id, key_hash')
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

    // Verify the provided key against stored hashes (using sync to avoid Worker issues)
    let matchedKeyId: string | null = null;
    for (const key of adminKeys) {
      try {
        const isMatch = compareSync(adminKey, key.key_hash);
        if (isMatch) {
          matchedKeyId = key.id;
          break;
        }
      } catch (hashError) {
        console.error('Hash comparison error:', hashError);
        continue;
      }
    }

    if (!matchedKeyId) {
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
      .eq('id', matchedKeyId);

    // Check if admin user exists, if not create one
    const adminEmail = 'admin@51talk-quality.system';
    
    // Generate a secure one-time password for this session
    const oneTimePassword = generateSecurePassword();

    // Try to get existing admin user
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
    let adminUser = existingUsers?.users?.find(u => u.email === adminEmail);

    if (!adminUser) {
      // Create admin user with secure password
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

      adminUser = newUser?.user;

      // Assign admin role
      if (adminUser) {
        await supabaseAdmin.from('user_roles').upsert({
          user_id: adminUser.id,
          role: 'admin'
        });
      }
    } else {
      // Update password for existing admin user to the new one-time password
      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
        adminUser.id,
        { password: oneTimePassword }
      );

      if (updateError) {
        console.error('Error updating admin password:', updateError);
        throw updateError;
      }
    }

    // Log admin access
    console.log('Admin key login successful at:', new Date().toISOString());

    // Return credentials for one-time use
    // The password is generated fresh each time and not stored in code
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
