import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    
    if (!supabaseUrl || !supabaseAnonKey) {
      console.error('Missing SUPABASE_URL or SUPABASE_ANON_KEY');
      return new Response(
        JSON.stringify({ success: false, message: 'Server configuration error' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create client with anon key for calling database functions
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    console.log('Validating admin key using database function...');

    // Validate admin key using the SECURITY DEFINER function
    const { data: validationResult, error: validationError } = await supabase
      .rpc('validate_admin_key', { input_key: adminKey });

    if (validationError) {
      console.error('Validation error:', validationError);
      return new Response(
        JSON.stringify({ success: false, message: 'Authentication service error' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if validation succeeded
    const validation = validationResult?.[0];
    if (!validation?.is_valid) {
      console.log('Invalid admin key attempt at:', new Date().toISOString());
      return new Response(
        JSON.stringify({ success: false, message: 'Invalid admin key' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Admin key validated successfully. Key ID:', validation.key_id);

    // Get service role key for admin operations (with fallback to ghhhh token)
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const adminToken = Deno.env.get('ghhhh');
    const token = serviceRoleKey || adminToken;
    
    // Check if we have any valid admin token
    if (!token || token.length < 10) {
      // Fallback: Return success but let the client know they need to sign in normally
      // The admin key was validated, but we can't create a temp password without a token
      console.log('No admin token available, returning validation success only');
      
      if (validation.linked_user_id) {
        // Return the linked user info so client can handle authentication differently
        return new Response(
          JSON.stringify({ 
            success: true, 
            requiresManualLogin: true,
            linkedUserId: validation.linked_user_id,
            message: 'Admin key valid. Please sign in with your credentials.' 
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      return new Response(
        JSON.stringify({ success: false, message: 'Admin authentication unavailable' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Using admin token for authentication (ghhhh fallback active:', !serviceRoleKey, ')');

    // Create admin client for user operations
    const supabaseAdmin = createClient(supabaseUrl, token, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    // Generate a secure one-time password for this session
    const oneTimePassword = generateSecurePassword();
    
    let adminUser: { id: string; email?: string } | null = null;
    let adminEmail: string;

    // Check if this key is linked to a specific user
    if (validation.linked_user_id) {
      // Get the linked user's details
      const { data: userData, error: userError } = await supabaseAdmin.auth.admin.getUserById(
        validation.linked_user_id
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

      console.log('Admin key login successful for user:', adminEmail, 'at:', new Date().toISOString());

    } else {
      // Legacy fallback: No linked user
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
          await supabase.from('user_roles').upsert({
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
