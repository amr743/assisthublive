import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { authenticateRequest, authErrorResponse, authorizeRole, ADMIN_ROLES } from "../_shared/auth.ts";
import { validators, validationErrorResponse, VALID_USER_ROLES } from "../_shared/validation.ts";
import { getAdminClient, logAdminOperation } from "../_shared/admin-service.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

function generatePassword(length = 12): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%';
  let password = '';
  const randomValues = new Uint32Array(length);
  crypto.getRandomValues(randomValues);
  for (let i = 0; i < length; i++) {
    password += chars.charAt(randomValues[i] % chars.length);
  }
  return password;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Log incoming request for debugging
    const authHeader = req.headers.get('Authorization');
    console.log('Create credentials request received:', {
      hasAuthHeader: !!authHeader,
      authHeaderLength: authHeader?.length ?? 0,
      method: req.method,
    });

    // AUTHENTICATION CHECK
    const auth = await authenticateRequest(req);
    if (auth.error) {
      console.error('Authentication failed:', auth.error);
      return new Response(
        JSON.stringify({ success: false, message: auth.error }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('User authenticated:', { userId: auth.user?.id, email: auth.user?.email });

    // AUTHORIZATION CHECK - Require admin role
    const { authorized, role } = await authorizeRole(auth.supabaseClient, auth.user!.id, ADMIN_ROLES);
    console.log('Authorization check:', { authorized, role, userId: auth.user?.id });
    
    if (!authorized) {
      console.error('Unauthorized credential creation attempt by user:', auth.user?.id, 'role:', role);
      return new Response(
        JSON.stringify({ success: false, message: `Admin access required. Your current role: ${role || 'none'}` }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { employeeName, crmName, position, role: newUserRole, fiftyOneEmail, recoveryEmail, phoneNumber } = await req.json();

    // INPUT VALIDATION
    const errors: string[] = [];

    if (!employeeName || !validators.text(employeeName, 1, 100)) {
      errors.push('Employee name must be 1-100 characters');
    }

    if (!crmName || !validators.text(crmName, 1, 50)) {
      errors.push('CRM name must be 1-50 characters');
    }

    if (position && !validators.text(position, 1, 100)) {
      errors.push('Position must be 1-100 characters');
    }

    if (!newUserRole || !validators.enum(newUserRole, VALID_USER_ROLES)) {
      errors.push('Invalid role specified. Must be one of: ' + VALID_USER_ROLES.join(', '));
    }

    if (!fiftyOneEmail || !validators.email(fiftyOneEmail)) {
      errors.push('Valid 51Talk email is required');
    }

    if (recoveryEmail && !validators.email(recoveryEmail)) {
      errors.push('Invalid recovery email format');
    }

    if (errors.length > 0) {
      return validationErrorResponse(errors);
    }

    // Get admin client using admin service token (ghhhh with fallback)
    const { client: supabaseAdmin, error: adminError, tokenSource } = getAdminClient();
    
    if (adminError || !supabaseAdmin) {
      console.error('Failed to initialize admin client:', adminError);
      return new Response(
        JSON.stringify({ success: false, message: 'Admin service unavailable' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    logAdminOperation('create_user_credentials', auth.user!.id, { 
      newUserEmail: fiftyOneEmail, 
      newUserRole,
      tokenSource 
    });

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

    // LOG ADMIN ACTION
    console.log('Admin creating user:', {
      admin_id: auth.user?.id,
      admin_email: auth.user?.email,
      new_user_email: fiftyOneEmail,
      new_user_role: newUserRole,
      timestamp: new Date().toISOString()
    });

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
        phone_number: phoneNumber || null,
        must_reset_password: true
      })
      .eq('user_id', userId);

    if (profileError) {
      console.error('Error updating profile:', profileError);
    }

    // Set user role
    const { error: roleError } = await supabaseAdmin
      .from('user_roles')
      .update({ role: newUserRole })
      .eq('user_id', userId);

    if (roleError) {
      // Try insert if update fails (in case role doesn't exist yet)
      await supabaseAdmin
        .from('user_roles')
        .upsert({ user_id: userId, role: newUserRole });
    }

    console.log('User created successfully:', { email: fiftyOneEmail, crmName, role: newUserRole, createdBy: auth.user?.id });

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