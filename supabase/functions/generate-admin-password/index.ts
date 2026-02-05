import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Generate a secure random password meeting all requirements
function generateSecurePassword(length: number = 16): string {
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const numbers = '0123456789';
  const special = '!@#$%^&*';
  const allChars = lowercase + uppercase + numbers + special;
  
  // Ensure at least one of each required type
  const required = [
    lowercase[Math.floor(Math.random() * lowercase.length)],
    uppercase[Math.floor(Math.random() * uppercase.length)],
    numbers[Math.floor(Math.random() * numbers.length)],
    special[Math.floor(Math.random() * special.length)],
  ];
  
  // Fill the rest randomly
  const remaining = length - required.length;
  const array = new Uint8Array(remaining);
  crypto.getRandomValues(array);
  const additionalChars = Array.from(array, (byte) => allChars[byte % allChars.length]);
  
  // Combine and shuffle
  const password = [...required, ...additionalChars];
  for (let i = password.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [password[i], password[j]] = [password[j], password[i]];
  }
  
  return password.join('');
}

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

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { targetUserId, targetEmail } = await req.json();

    if (!targetUserId && !targetEmail) {
      return new Response(
        JSON.stringify({ success: false, message: 'Target user ID or email required' }),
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

    // Find user by ID or email
    let userId = targetUserId;
    let userEmail = targetEmail;

    if (!userId && targetEmail) {
      // Look up user by email
      const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
      const user = existingUsers?.users?.find((u: { email?: string }) => u.email === targetEmail);
      if (!user) {
        return new Response(
          JSON.stringify({ success: false, message: 'User not found with that email' }),
          { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      userId = user.id;
      userEmail = user.email;
    }

    // Verify target is an admin
    const { data: targetRole, error: roleError } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .single();

    if (roleError || !targetRole) {
      return new Response(
        JSON.stringify({ success: false, message: 'User role not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (targetRole.role !== 'admin') {
      return new Response(
        JSON.stringify({ success: false, message: 'Can only generate passwords for admin users' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get user profile info
    const { data: profileData } = await supabaseAdmin
      .from('profiles')
      .select('name, crm_name, fiftyone_email, phone_number')
      .eq('user_id', userId)
      .single();

    // Generate secure temporary password
    const temporaryPassword = generateSecurePassword(16);

    // Update the user's password in auth.users
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(userId, {
      password: temporaryPassword
    });

    if (updateError) {
      console.error('Failed to update password:', updateError);
      return new Response(
        JSON.stringify({ success: false, message: 'Failed to update password: ' + updateError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Set must_reset_password flag
    const { error: profileUpdateError } = await supabaseAdmin
      .from('profiles')
      .update({ must_reset_password: true })
      .eq('user_id', userId);

    if (profileUpdateError) {
      console.error('Failed to set must_reset_password:', profileUpdateError);
      // Don't fail the whole operation, password was already set
    }

    // Log to admin audit log
    const authHeader = req.headers.get('authorization');
    let adminUserId = null;
    if (authHeader) {
      const token = authHeader.replace('Bearer ', '');
      const { data: { user: adminUser } } = await supabaseAdmin.auth.getUser(token);
      adminUserId = adminUser?.id;
    }

    if (adminUserId) {
      await supabaseAdmin
        .from('admin_audit_log')
        .insert({
          admin_id: adminUserId,
          action_type: 'reset_admin_password',
          target_type: 'user',
          target_id: userId,
          target_details: {
            email: userEmail,
            name: profileData?.name || 'Unknown',
            crm_name: profileData?.crm_name || null
          }
        });
    }

    console.log(`Generated temporary password for admin: ${userEmail} at ${new Date().toISOString()}`);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Temporary password generated successfully',
        temporaryPassword,
        userInfo: {
          userId,
          email: userEmail,
          name: profileData?.name || 'Unknown',
          crmName: profileData?.crm_name || null,
          phone: profileData?.phone_number || null
        },
        note: 'This password is shown only once. The user must reset their password on first login via OTP verification.'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Generate admin password error:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate password';
    return new Response(
      JSON.stringify({ success: false, message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
