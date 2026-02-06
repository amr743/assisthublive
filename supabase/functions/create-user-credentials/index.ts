import { serve } from "https://deno.land/std@0.208.0/http/server.ts";
import { authenticateRequest, authErrorResponse, authorizeRole, ADMIN_ROLES } from "../_shared/auth.ts";
import { validators, validationErrorResponse, VALID_USER_ROLES } from "../_shared/validation.ts";
import { getAdminClient, logAdminOperation } from "../_shared/admin-service.ts";
import { Resend } from "https://esm.sh/resend@4.0.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Domain configuration - @assisthub.live
const SYSTEM_DOMAIN = '@assisthub.live';
const LOGIN_URL = 'https://assisthublive.lovable.app/auth';

function generatePassword(length = 16): string {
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

// Generate system email from CRM name
function generateSystemEmail(crmName: string): string {
  // Remove prefix patterns like EGLP-, EGSS-, EG-, etc.
  const prefixPattern = /^[A-Z]{2,4}-/i;
  const username = crmName.replace(prefixPattern, '').toLowerCase();
  
  // Sanitize: remove special chars except dots and hyphens
  const sanitized = username
    .replace(/[^a-z0-9.-]/g, '')
    .replace(/\.+/g, '.')
    .replace(/^\.+|\.+$/g, ''); // Remove leading/trailing dots
  
  return `${sanitized}${SYSTEM_DOMAIN}`;
}

// Validate system email domain
function isValidSystemEmail(email: string): boolean {
  return !!email && email.toLowerCase().endsWith(SYSTEM_DOMAIN);
}

// Log credential operation
async function logCredentialOperation(
  supabaseAdmin: any,
  actionType: 'create' | 'reset' | 'revoke' | 'reactivate',
  performedBy: string,
  targetEmail: string,
  targetCrmName: string | null,
  targetRole: string | null,
  userId: string | null,
  details: Record<string, any> = {}
) {
  try {
    await supabaseAdmin
      .from('credential_logs')
      .insert({
        user_id: userId,
        action_type: actionType,
        performed_by: performedBy,
        target_email: targetEmail,
        target_crm_name: targetCrmName,
        target_role: targetRole,
        details: details
      });
    console.log(`Credential operation logged: ${actionType} for ${targetEmail}`);
  } catch (error) {
    console.error('Failed to log credential operation:', error);
  }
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

    const { employeeName, crmName, position, role: newUserRole, gmail, fiftyoneEmail, phoneNumber } = await req.json();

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

    // Gmail is now optional - for notifications only
    if (gmail && !validators.email(gmail)) {
      errors.push('Invalid Gmail address format');
    }

    if (errors.length > 0) {
      return validationErrorResponse(errors);
    }

    // Generate system email from CRM name
    const systemEmail = generateSystemEmail(crmName);
    console.log('Generated system email:', { crmName, systemEmail });

    // Get admin client using admin service token
    const { client: supabaseAdmin, error: adminError, tokenSource } = getAdminClient();
    
    if (adminError || !supabaseAdmin) {
      console.error('Failed to initialize admin client:', adminError);
      return new Response(
        JSON.stringify({ success: false, message: 'Admin service unavailable' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    logAdminOperation('create_user_credentials', auth.user!.id, { 
      newUserEmail: systemEmail, 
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

    // Check if system email already exists - if so, reset their password
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
    const existingUser = existingUsers?.users?.find(u => u.email === systemEmail);

    // Generate temporary password
    const temporaryPassword = generatePassword();

    // If user exists, reset their password and return new credentials
    if (existingUser) {
      console.log('User exists, resetting password:', { email: systemEmail, userId: existingUser.id });
      
      // Update password
      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
        existingUser.id,
        { password: temporaryPassword }
      );

      if (updateError) {
        console.error('Error resetting password:', updateError);
        throw updateError;
      }

      // Ensure profile exists for this user (might be missing due to old bug)
      const { data: existingProfileData, error: profileCheckError } = await supabaseAdmin
        .from('profiles')
        .select('id, crm_name')
        .eq('user_id', existingUser.id)
        .single();

      if (profileCheckError || !existingProfileData) {
        // Profile doesn't exist - create it
        console.log('Creating missing profile for existing user:', existingUser.id);
        const { error: createProfileError } = await supabaseAdmin
          .from('profiles')
          .insert({
            user_id: existingUser.id,
            name: employeeName,
            email: systemEmail,
            crm_name: crmName,
            position: position || null,
            gmail_email: gmail || null,
            phone_number: phoneNumber || null,
            must_reset_password: true,
            is_active: true
          });

        if (createProfileError) {
          console.error('Error creating profile for existing user:', createProfileError);
        }

        // Also ensure role exists
        const { error: roleInsertError } = await supabaseAdmin
          .from('user_roles')
          .insert({ user_id: existingUser.id, role: newUserRole })
          .select()
          .single();

        if (roleInsertError && roleInsertError.code !== '23505') { // Ignore duplicate key
          console.error('Error creating role for existing user:', roleInsertError);
        }
      } else {
        // Profile exists - update it
        await supabaseAdmin
          .from('profiles')
          .update({ must_reset_password: true })
          .eq('user_id', existingUser.id);
      }

      // Get updated profile info
      const { data: finalProfile } = await supabaseAdmin
        .from('profiles')
        .select('crm_name')
        .eq('user_id', existingUser.id)
        .single();

      // Log credential reset operation
      await logCredentialOperation(
        supabaseAdmin,
        'reset',
        auth.user!.id,
        systemEmail,
        finalProfile?.crm_name || crmName,
        newUserRole,
        existingUser.id,
        { isPasswordReset: true }
      );

      // Send reset email if Gmail provided
      const resendApiKey = Deno.env.get('RESEND_API_KEY');
      let emailSent = false;
      
      if (resendApiKey && gmail) {
        const resend = new Resend(resendApiKey);
        try {
          const { error: emailError } = await resend.emails.send({
            from: 'AssistHub <onboarding@resend.dev>',
            to: [gmail],
            subject: 'AssistHub - Password Reset',
            html: `
              <!DOCTYPE html>
              <html>
              <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 40px 20px; background-color: #f5f5f5;">
                <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; padding: 40px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                  <h1 style="color: #f97316; margin: 0 0 20px 0; font-size: 24px;">Password Reset</h1>
                  <p style="color: #4a4a4a; margin: 0 0 24px 0; font-size: 16px;">Your password has been reset by an administrator.</p>
                  <div style="background: #f8f9fa; border-radius: 8px; padding: 24px; margin: 0 0 24px 0;">
                    <div style="margin-bottom: 16px;">
                      <p style="color: #666; margin: 0 0 4px 0; font-size: 12px; text-transform: uppercase;">System Email</p>
                      <p style="color: #1a1a1a; margin: 0; font-size: 18px; font-weight: bold; font-family: monospace;">${systemEmail}</p>
                    </div>
                    <div style="margin-bottom: 16px;">
                      <p style="color: #666; margin: 0 0 4px 0; font-size: 12px; text-transform: uppercase;">CRM Name</p>
                      <p style="color: #1a1a1a; margin: 0; font-size: 18px; font-weight: bold; font-family: monospace;">${finalProfile?.crm_name || crmName}</p>
                    </div>
                    <div>
                      <p style="color: #666; margin: 0 0 4px 0; font-size: 12px; text-transform: uppercase;">New Temporary Password</p>
                      <p style="color: #1a1a1a; margin: 0; font-size: 18px; font-weight: bold; font-family: monospace;">${temporaryPassword}</p>
                    </div>
                  </div>
                  <p style="color: #4a4a4a; margin: 0; font-size: 14px;">Login at <a href="${LOGIN_URL}" style="color: #f97316;">${LOGIN_URL}</a></p>
                </div>
              </body>
              </html>
            `,
          });
          if (!emailError) emailSent = true;
        } catch (e) {
          console.error('Email error:', e);
        }
      }

      const emailParts = systemEmail.split('@');
      const maskedEmail = emailParts[0].substring(0, 2) + '****@' + emailParts[1];

      return new Response(
        JSON.stringify({
          success: true,
          message: `Password reset for existing user`,
          emailSent,
          maskedEmail,
          systemEmail,
          temporaryPassword,
          crmName: finalProfile?.crm_name || crmName,
          loginUrl: LOGIN_URL,
          isReset: true
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // LOG ADMIN ACTION
    console.log('Admin creating user:', {
      admin_id: auth.user?.id,
      admin_email: auth.user?.email,
      new_user_email: systemEmail,
      new_user_role: newUserRole,
      timestamp: new Date().toISOString()
    });

    // Create user in Supabase Auth with system email (@assisthub.live)
    const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: systemEmail,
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
      throw new Error('Failed to create user - no user ID returned');
    }

    console.log('Auth user created successfully:', { userId, email: systemEmail });

    // Create profile with system email
    console.log('Creating profile for new user:', userId);
    
    const { data: insertedProfile, error: profileInsertError } = await supabaseAdmin
      .from('profiles')
      .insert({
        user_id: userId,
        name: employeeName,
        email: systemEmail,
        crm_name: crmName,
        position: position || null,
        gmail_email: gmail || null,
        fiftyone_email: fiftyoneEmail || null,
        phone_number: phoneNumber || null,
        must_reset_password: true,
        is_active: true
      })
      .select('id, crm_name')
      .single();

    if (profileInsertError) {
      console.error('Profile INSERT failed:', profileInsertError);
      
      // If insert fails due to duplicate, try upsert
      if (profileInsertError.code === '23505') {
        console.log('Profile exists, updating instead...');
        const { error: upsertError } = await supabaseAdmin
          .from('profiles')
          .upsert({
            user_id: userId,
            name: employeeName,
            email: systemEmail,
            crm_name: crmName,
            position: position || null,
            gmail_email: gmail || null,
            phone_number: phoneNumber || null,
            must_reset_password: true,
            is_active: true
          }, { onConflict: 'user_id' });
        
        if (upsertError) {
          console.error('Profile UPSERT also failed:', upsertError);
          throw new Error(`Failed to create profile: ${upsertError.message}`);
        }
      } else {
        throw new Error(`Failed to create profile: ${profileInsertError.message}`);
      }
    } else {
      console.log('Profile created successfully:', insertedProfile);
    }

    // Create user role
    console.log('Creating user role:', { userId, role: newUserRole });
    
    const { error: roleInsertError } = await supabaseAdmin
      .from('user_roles')
      .insert({ user_id: userId, role: newUserRole });

    if (roleInsertError) {
      console.error('Role INSERT failed:', roleInsertError);
      
      if (roleInsertError.code === '23505') {
        console.log('Role exists, updating instead...');
        const { error: roleUpdateError } = await supabaseAdmin
          .from('user_roles')
          .update({ role: newUserRole })
          .eq('user_id', userId);
        
        if (roleUpdateError) {
          console.error('Role UPDATE also failed:', roleUpdateError);
        }
      }
    } else {
      console.log('Role created successfully');
    }

    // VERIFICATION STEP
    console.log('Verifying profile and role creation...');
    
    const { data: verifyProfile, error: verifyProfileError } = await supabaseAdmin
      .from('profiles')
      .select('id, user_id, name, crm_name, email')
      .eq('user_id', userId)
      .single();

    if (verifyProfileError || !verifyProfile) {
      console.error('CRITICAL: Profile verification failed!', verifyProfileError);
      throw new Error('Profile creation verification failed - profile not found after insert');
    }

    console.log('Profile verified:', { 
      profileId: verifyProfile.id, 
      userId: verifyProfile.user_id, 
      crmName: verifyProfile.crm_name 
    });

    const { data: verifyRole, error: verifyRoleError } = await supabaseAdmin
      .from('user_roles')
      .select('user_id, role')
      .eq('user_id', userId)
      .single();

    if (verifyRoleError || !verifyRole) {
      console.error('WARNING: Role verification failed!', verifyRoleError);
    } else {
      console.log('Role verified:', verifyRole);
    }

    // Log credential creation
    await logCredentialOperation(
      supabaseAdmin,
      'create',
      auth.user!.id,
      systemEmail,
      crmName,
      newUserRole,
      userId,
      { isNewUser: true }
    );

    // Send welcome email with credentials if Gmail provided
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    let emailSent = false;
    
    if (resendApiKey && gmail) {
      const resend = new Resend(resendApiKey);
      
      try {
        const { error: emailError } = await resend.emails.send({
          from: 'AssistHub <onboarding@resend.dev>',
          to: [gmail],
          subject: 'Welcome to AssistHub - Your Login Credentials',
          html: `
            <!DOCTYPE html>
            <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 40px 20px; background-color: #f5f5f5;">
              <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; padding: 40px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                <h1 style="color: #f97316; margin: 0 0 20px 0; font-size: 24px;">Welcome to AssistHub!</h1>
                <p style="color: #4a4a4a; margin: 0 0 24px 0; font-size: 16px; line-height: 1.5;">
                  Hello ${employeeName},<br><br>
                  Your account has been created. Here are your login credentials:
                </p>
                
                <div style="background: #f8f9fa; border-radius: 8px; padding: 24px; margin: 0 0 24px 0;">
                  <div style="margin-bottom: 16px;">
                    <p style="color: #666; margin: 0 0 4px 0; font-size: 12px; text-transform: uppercase;">System Email</p>
                    <p style="color: #1a1a1a; margin: 0; font-size: 18px; font-weight: bold; font-family: monospace;">${systemEmail}</p>
                  </div>
                  <div style="margin-bottom: 16px;">
                    <p style="color: #666; margin: 0 0 4px 0; font-size: 12px; text-transform: uppercase;">Username (CRM Name)</p>
                    <p style="color: #1a1a1a; margin: 0; font-size: 18px; font-weight: bold; font-family: monospace;">${crmName}</p>
                  </div>
                  <div>
                    <p style="color: #666; margin: 0 0 4px 0; font-size: 12px; text-transform: uppercase;">Temporary Password</p>
                    <p style="color: #1a1a1a; margin: 0; font-size: 18px; font-weight: bold; font-family: monospace;">${temporaryPassword}</p>
                  </div>
                </div>
                
                <div style="background: #fef3c7; border-radius: 8px; padding: 16px; margin: 0 0 24px 0;">
                  <p style="color: #92400e; margin: 0; font-size: 14px;">
                    ⚠️ Please change your password after your first login for security.
                  </p>
                </div>
                
                <a href="${LOGIN_URL}" style="display: inline-block; background: #f97316; color: white; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: 600;">Login to AssistHub</a>
                
                <p style="color: #999; margin: 24px 0 0 0; font-size: 12px;">
                  If you have any issues logging in, please contact your administrator.
                </p>
              </div>
            </body>
            </html>
          `,
        });

        if (emailError) {
          console.error('Error sending welcome email:', emailError);
        } else {
          console.log('Welcome email sent successfully to:', gmail);
          emailSent = true;
        }
      } catch (emailErr) {
        console.error('Failed to send welcome email:', emailErr);
      }
    }

    const emailParts = systemEmail.split('@');
    const maskedEmail = emailParts[0].substring(0, 2) + '****@' + emailParts[1];

    console.log('User creation completed successfully:', {
      userId,
      email: systemEmail,
      crmName,
      role: newUserRole,
      emailSent
    });

    return new Response(
      JSON.stringify({
        success: true,
        message: `Credentials created for ${employeeName}`,
        emailSent,
        maskedEmail,
        systemEmail,
        temporaryPassword,
        crmName,
        loginUrl: LOGIN_URL,
        isReset: false
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in create-user-credentials:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        message: error.message || 'Failed to create credentials',
        error: error.toString()
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
