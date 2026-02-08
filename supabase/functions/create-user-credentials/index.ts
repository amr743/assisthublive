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

    const { employeeName, crmName: rawCrmName, position, role: newUserRole, gmail, fiftyoneEmail, phoneNumber } = await req.json();

    // Trim CRM name to prevent whitespace issues
    const crmName = rawCrmName?.trim() || '';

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

    // Check if CRM name already exists — if so, perform a PASSWORD RESET (not rejection)
    const { data: existingCrmProfile } = await supabaseAdmin
      .from('profiles')
      .select('id, user_id, name, email, crm_name, gmail_email, position')
      .eq('crm_name', crmName)
      .maybeSingle();

    if (existingCrmProfile) {
      console.log('CRM name exists — performing password reset for user:', existingCrmProfile.user_id);
      
      const resetTempPassword = generatePassword();
      
      // Update auth password
      const { error: resetAuthError } = await supabaseAdmin.auth.admin.updateUserById(
        existingCrmProfile.user_id,
        { password: resetTempPassword }
      );

      if (resetAuthError) {
        console.error('Error resetting password for existing CRM user:', resetAuthError);
        throw resetAuthError;
      }

      // Set must_reset_password flag and update gmail if provided
      const profileUpdate: Record<string, any> = { must_reset_password: true };
      if (gmail) profileUpdate.gmail_email = gmail;
      
      await supabaseAdmin
        .from('profiles')
        .update(profileUpdate)
        .eq('user_id', existingCrmProfile.user_id);

      // Log credential reset
      await logCredentialOperation(
        supabaseAdmin,
        'reset',
        auth.user!.id,
        existingCrmProfile.email,
        existingCrmProfile.crm_name,
        newUserRole,
        existingCrmProfile.user_id,
        { isPasswordReset: true, resetViaCrmLookup: true }
      );

      // Send reset email to gmail
      const resetGmail = gmail || existingCrmProfile.gmail_email;
      const resendApiKey = Deno.env.get('RESEND_API_KEY');
      let emailSent = false;
      
      if (resendApiKey && resetGmail) {
        const resend = new Resend(resendApiKey);
        try {
          const { error: emailError } = await resend.emails.send({
            from: '51Talk AssistHub <noreply@assisthub.live>',
            to: [resetGmail],
            subject: '🔐 AssistHub - Password Reset',
            html: `
              <!DOCTYPE html>
              <html>
              <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
              <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
                <table role="presentation" style="width: 100%; border-collapse: collapse;">
                  <tr><td align="center" style="padding: 40px 20px;">
                    <table role="presentation" style="width: 100%; max-width: 600px; border-collapse: collapse; background-color: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">
                      <tr><td style="background: linear-gradient(135deg, #FFD700 0%, #0066CC 100%); padding: 30px 40px; text-align: center;">
                        <h1 style="margin: 0; color: white; font-size: 24px; font-weight: 700;">51Talk AssistHub</h1>
                        <p style="margin: 10px 0 0 0; color: rgba(255,255,255,0.9); font-size: 14px;">Password Reset Notification</p>
                      </td></tr>
                      <tr><td style="padding: 30px 40px;">
                        <p style="margin: 0 0 20px 0; color: #333; font-size: 16px;">Hello <strong>${existingCrmProfile.name}</strong>,</p>
                        <p style="margin: 0 0 24px 0; color: #666; font-size: 14px; line-height: 1.6;">Your password has been reset by an administrator. Please use the credentials below to log in and set a new password.</p>
                        <div style="background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%); border-radius: 12px; padding: 24px; margin: 0 0 24px 0; border: 1px solid #e2e8f0;">
                          <table style="width: 100%; border-collapse: collapse;">
                            <tr><td style="padding: 8px 0;"><span style="color: #94a3b8; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">System Email</span><br><span style="color: #0f172a; font-size: 16px; font-weight: 600; font-family: 'SF Mono', Monaco, monospace;">${existingCrmProfile.email}</span></td></tr>
                            <tr><td style="padding: 8px 0; border-top: 1px solid #e2e8f0;"><span style="color: #94a3b8; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">CRM Name</span><br><span style="color: #0f172a; font-size: 16px; font-weight: 600; font-family: 'SF Mono', Monaco, monospace;">${existingCrmProfile.crm_name}</span></td></tr>
                            <tr><td style="padding: 8px 0; border-top: 1px solid #e2e8f0;"><span style="color: #94a3b8; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">New Temporary Password</span><br><span style="color: #0f172a; font-size: 16px; font-weight: 600; font-family: 'SF Mono', Monaco, monospace;">${resetTempPassword}</span></td></tr>
                          </table>
                        </div>
                        <div style="background: #fef3c7; border-radius: 8px; padding: 14px 16px; margin: 0 0 24px 0; border-left: 4px solid #f59e0b;">
                          <p style="color: #92400e; margin: 0; font-size: 13px; font-weight: 600;">⚠️ You MUST change your password on first login.</p>
                        </div>
                        <p style="text-align: center; margin: 0 0 24px 0;">
                          <a href="${LOGIN_URL}" style="display: inline-block; background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600; font-size: 15px;">Login to AssistHub</a>
                        </p>
                      </td></tr>
                      <tr><td style="background-color: #f9fafb; padding: 20px 40px; text-align: center; border-top: 1px solid #e5e5e5;">
                        <p style="margin: 0; color: #999; font-size: 12px;">This is an automated notification from 51Talk AssistHub.</p>
                        <p style="margin: 5px 0 0 0; color: #999; font-size: 12px;">© 2026 51Talk Adult LOB - Quality Assurance Team</p>
                      </td></tr>
                    </table>
                  </td></tr>
                </table>
              </body>
              </html>
            `,
          });
          if (!emailError) emailSent = true;
        } catch (e) {
          console.error('Email error during CRM reset:', e);
        }
      }

      const emailParts = existingCrmProfile.email.split('@');
      const maskedEmail = emailParts[0].substring(0, 2) + '****@' + emailParts[1];

      return new Response(
        JSON.stringify({
          success: true,
          message: `Password reset for ${existingCrmProfile.name}`,
          emailSent,
          maskedEmail,
          systemEmail: existingCrmProfile.email,
          temporaryPassword: resetTempPassword,
          crmName: existingCrmProfile.crm_name,
          loginUrl: LOGIN_URL,
          isReset: true
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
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
            from: '51Talk AssistHub <noreply@assisthub.live>',
            to: [gmail],
            subject: '🔐 AssistHub - Password Reset',
            html: `
              <!DOCTYPE html>
              <html>
              <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
              <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
                <table role="presentation" style="width: 100%; border-collapse: collapse;">
                  <tr><td align="center" style="padding: 40px 20px;">
                    <table role="presentation" style="width: 100%; max-width: 600px; border-collapse: collapse; background-color: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">
                      <tr><td style="background: linear-gradient(135deg, #FFD700 0%, #0066CC 100%); padding: 30px 40px; text-align: center;">
                        <h1 style="margin: 0; color: white; font-size: 24px; font-weight: 700;">51Talk AssistHub</h1>
                        <p style="margin: 10px 0 0 0; color: rgba(255,255,255,0.9); font-size: 14px;">Password Reset Notification</p>
                      </td></tr>
                      <tr><td style="padding: 30px 40px;">
                        <p style="margin: 0 0 20px 0; color: #333; font-size: 16px;">Hello <strong>${employeeName}</strong>,</p>
                        <p style="margin: 0 0 24px 0; color: #666; font-size: 14px; line-height: 1.6;">Your password has been reset by an administrator. Please use the credentials below to log in and set a new password.</p>
                        <div style="background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%); border-radius: 12px; padding: 24px; margin: 0 0 24px 0; border: 1px solid #e2e8f0;">
                          <table style="width: 100%; border-collapse: collapse;">
                            <tr><td style="padding: 8px 0;"><span style="color: #94a3b8; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">System Email</span><br><span style="color: #0f172a; font-size: 16px; font-weight: 600; font-family: 'SF Mono', Monaco, monospace;">${systemEmail}</span></td></tr>
                            <tr><td style="padding: 8px 0; border-top: 1px solid #e2e8f0;"><span style="color: #94a3b8; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">CRM Name</span><br><span style="color: #0f172a; font-size: 16px; font-weight: 600; font-family: 'SF Mono', Monaco, monospace;">${finalProfile?.crm_name || crmName}</span></td></tr>
                            <tr><td style="padding: 8px 0; border-top: 1px solid #e2e8f0;"><span style="color: #94a3b8; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">New Temporary Password</span><br><span style="color: #0f172a; font-size: 16px; font-weight: 600; font-family: 'SF Mono', Monaco, monospace;">${temporaryPassword}</span></td></tr>
                          </table>
                        </div>
                        <div style="background: #fef3c7; border-radius: 8px; padding: 14px 16px; margin: 0 0 24px 0; border-left: 4px solid #f59e0b;">
                          <p style="color: #92400e; margin: 0; font-size: 13px; font-weight: 600;">⚠️ You MUST change your password on first login.</p>
                        </div>
                        <p style="text-align: center; margin: 0 0 24px 0;">
                          <a href="${LOGIN_URL}" style="display: inline-block; background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600; font-size: 15px;">Login to AssistHub</a>
                        </p>
                      </td></tr>
                      <tr><td style="background-color: #f9fafb; padding: 20px 40px; text-align: center; border-top: 1px solid #e5e5e5;">
                        <p style="margin: 0; color: #999; font-size: 12px;">This is an automated notification from 51Talk AssistHub.</p>
                        <p style="margin: 5px 0 0 0; color: #999; font-size: 12px;">© 2026 51Talk Adult LOB - Quality Assurance Team</p>
                      </td></tr>
                    </table>
                  </td></tr>
                </table>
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
          from: '51Talk AssistHub <noreply@assisthub.live>',
          to: [gmail],
          subject: '🎉 Welcome to AssistHub - Your Login Credentials',
          html: `
            <!DOCTYPE html>
            <html>
            <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
            <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
              <table role="presentation" style="width: 100%; border-collapse: collapse;">
                <tr><td align="center" style="padding: 40px 20px;">
                  <table role="presentation" style="width: 100%; max-width: 600px; border-collapse: collapse; background-color: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">
                    <tr><td style="background: linear-gradient(135deg, #FFD700 0%, #0066CC 100%); padding: 30px 40px; text-align: center;">
                      <h1 style="margin: 0; color: white; font-size: 24px; font-weight: 700;">51Talk AssistHub</h1>
                      <p style="margin: 10px 0 0 0; color: rgba(255,255,255,0.9); font-size: 14px;">Welcome to the Team!</p>
                    </td></tr>
                    <tr><td style="padding: 30px 40px;">
                      <p style="margin: 0 0 20px 0; color: #333; font-size: 16px;">Hello <strong>${employeeName}</strong>,</p>
                      <p style="margin: 0 0 24px 0; color: #666; font-size: 14px; line-height: 1.6;">Your AssistHub account has been created. Below are your login credentials — please keep them safe and change your password upon first login.</p>
                      <div style="background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%); border-radius: 12px; padding: 24px; margin: 0 0 24px 0; border: 1px solid #e2e8f0;">
                        <table style="width: 100%; border-collapse: collapse;">
                          <tr><td style="padding: 8px 0;"><span style="color: #94a3b8; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">System Email</span><br><span style="color: #0f172a; font-size: 16px; font-weight: 600; font-family: 'SF Mono', Monaco, monospace;">${systemEmail}</span></td></tr>
                          <tr><td style="padding: 8px 0; border-top: 1px solid #e2e8f0;"><span style="color: #94a3b8; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Username (CRM Name)</span><br><span style="color: #0f172a; font-size: 16px; font-weight: 600; font-family: 'SF Mono', Monaco, monospace;">${crmName}</span></td></tr>
                          <tr><td style="padding: 8px 0; border-top: 1px solid #e2e8f0;"><span style="color: #94a3b8; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Temporary Password</span><br><span style="color: #0f172a; font-size: 16px; font-weight: 600; font-family: 'SF Mono', Monaco, monospace;">${temporaryPassword}</span></td></tr>
                        </table>
                      </div>
                      <div style="background: #fef3c7; border-radius: 8px; padding: 14px 16px; margin: 0 0 24px 0; border-left: 4px solid #f59e0b;">
                        <p style="color: #92400e; margin: 0; font-size: 13px; font-weight: 600;">⚠️ You MUST change your password on your first login for security purposes.</p>
                      </div>
                      <p style="text-align: center; margin: 0 0 24px 0;">
                        <a href="${LOGIN_URL}" style="display: inline-block; background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); color: white; text-decoration: none; padding: 14px 32px; border-radius: 8px; font-weight: 600; font-size: 15px;">Login to AssistHub</a>
                      </p>
                      <p style="color: #999; margin: 0; font-size: 12px;">If you have any issues logging in, please contact your administrator.</p>
                    </td></tr>
                    <tr><td style="background-color: #f9fafb; padding: 20px 40px; text-align: center; border-top: 1px solid #e5e5e5;">
                      <p style="margin: 0; color: #999; font-size: 12px;">This is an automated notification from 51Talk AssistHub.</p>
                      <p style="margin: 5px 0 0 0; color: #999; font-size: 12px;">© 2026 51Talk Adult LOB - Quality Assurance Team</p>
                    </td></tr>
                  </table>
                </td></tr>
              </table>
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
