import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

function generatePassword(length = 12): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%';
  let password = '';
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { employeeName, crmName, position, role, fiftyOneEmail, recoveryEmail } = await req.json();

    // Validate required fields
    if (!employeeName || !crmName || !role || !fiftyOneEmail) {
      return new Response(
        JSON.stringify({ success: false, message: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase admin client
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    // Check if CRM name already exists
    const { data: existingProfile } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('crm_name', crmName)
      .single();

    if (existingProfile) {
      return new Response(
        JSON.stringify({ success: false, message: 'CRM name already exists' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if email already exists
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
    const emailExists = existingUsers?.users?.some(u => u.email === fiftyOneEmail);

    if (emailExists) {
      return new Response(
        JSON.stringify({ success: false, message: 'Email already registered' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Generate temporary password
    const temporaryPassword = generatePassword();

    // Create user in Supabase Auth
    const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: fiftyOneEmail,
      password: temporaryPassword,
      email_confirm: true,
      user_metadata: { 
        name: employeeName,
        crm_name: crmName 
      }
    });

    if (createError) {
      console.error('Error creating user:', createError);
      throw createError;
    }

    const userId = newUser?.user?.id;

    if (!userId) {
      throw new Error('Failed to create user');
    }

    // Update profile with additional fields
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .update({
        crm_name: crmName,
        position: position || null,
        fiftyone_email: fiftyOneEmail,
        recovery_email: recoveryEmail || null,
        must_reset_password: true
      })
      .eq('user_id', userId);

    if (profileError) {
      console.error('Error updating profile:', profileError);
    }

    // Set user role
    const { error: roleError } = await supabaseAdmin
      .from('user_roles')
      .update({ role: role })
      .eq('user_id', userId);

    if (roleError) {
      // Try insert if update fails (in case role doesn't exist yet)
      await supabaseAdmin
        .from('user_roles')
        .upsert({ user_id: userId, role: role });
    }

    console.log('User created successfully:', { email: fiftyOneEmail, crmName, role });

    return new Response(
      JSON.stringify({
        success: true,
        temporaryPassword,
        message: 'User credentials created successfully'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Create credentials error:', error);
    const message = error instanceof Error ? error.message : 'Failed to create credentials';
    return new Response(
      JSON.stringify({ success: false, message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
