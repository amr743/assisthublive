import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { authenticateRequest, authErrorResponse, authorizeRole, ADMIN_ROLES } from "../_shared/auth.ts";
import { validators, validationErrorResponse, VALID_USER_ROLES } from "../_shared/validation.ts";
import { getAdminClient, logAdminOperation } from "../_shared/admin-service.ts";
import { Resend } from "https://esm.sh/resend@4.0.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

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

// Validate Gmail domain
function isValidGmail(email: string): boolean {
  return !!email && email.toLowerCase().endsWith('@gmail.com');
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

    const { employeeName, crmName, position, role: newUserRole, gmail, phoneNumber } = await req.json();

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

    // Gmail validation (required)
    if (!gmail || !validators.email(gmail)) {
      errors.push('Valid Gmail address is required');
    } else if (!isValidGmail(gmail)) {
      errors.push('Email must be a Gmail address (@gmail.com)');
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
      newUserEmail: gmail, 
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

    // Check if email already exists - if so, reset their password
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
    const existingUser = existingUsers?.users?.find(u => u.email === gmail);

    // Generate temporary password
    const temporaryPassword = generatePassword();

    // If user exists, reset their password and return new credentials
    if (existingUser) {
      console.log('User exists, resetting password:', { email: gmail, userId: existingUser.id });
      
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
            email: gmail,
            crm_name: crmName,
            position: position || null,
            gmail_email: gmail,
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

      // Send reset email
      const resendApiKey = Deno.env.get('RESEND_API_KEY');
      let emailSent = false;
      
      if (resendApiKey) {
        const resend = new Resend(resendApiKey);
        try {
          const { error: emailError } = await resend.emails.send({
            from: '51Talk AssistHub <onboarding@resend.dev>',
            to: [gmail],
            subject: '51Talk AssistHub - Password Reset',
            html: `
              <!DOCTYPE html>
              <html>
              <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 40px 20px; background-color: #f5f5f5;">
                <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; padding: 40px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                  <h1 style="color: #f97316; margin: 0 0 20px 0; font-size: 24px;">Password Reset</h1>
                  <p style="color: #4a4a4a; margin: 0 0 24px 0; font-size: 16px;">Your password has been reset by an administrator.</p>
                  <div style="background: #f8f9fa; border-radius: 8px; padding: 24px; margin: 0 0 24px 0;">
                    <div style="margin-bottom: 16px;">
                      <p style="color: #666; margin: 0 0 4px 0; font-size: 12px; text-transform: uppercase;">CRM Name</p>
                      <p style="color: #1a1a1a; margin: 0; font-size: 18px; font-weight: bold; font-family: monospace;">${finalProfile?.crm_name || crmName}</p>
                    </div>
                    <div>
                      <p style="color: #666; margin: 0 0 4px 0; font-size: 12px; text-transform: uppercase;">New Temporary Password</p>
                      <p style="color: #1a1a1a; margin: 0; font-size: 18px; font-weight: bold; font-family: monospace;">${temporaryPassword}</p>
                    </div>
                  </div>
                  <p style="color: #4a4a4a; margin: 0; font-size: 14px;">Login at <a href="https://assisthubvo.lovable.app/auth" style="color: #f97316;">assisthubvo.lovable.app/auth</a></p>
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

      const emailParts = gmail.split('@');
      const maskedEmail = emailParts[0].substring(0, 2) + '****@' + emailParts[1];

      return new Response(
        JSON.stringify({
          success: true,
          message: `Password reset for existing user`,
          emailSent,
          maskedEmail,
          temporaryPassword,
          crmName: finalProfile?.crm_name || crmName,
          loginUrl: 'https://assisthubvo.lovable.app/auth',
          isReset: true
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // LOG ADMIN ACTION
    console.log('Admin creating user:', {
      admin_id: auth.user?.id,
      admin_email: auth.user?.email,
      new_user_email: gmail,
      new_user_role: newUserRole,
      timestamp: new Date().toISOString()
    });

    // Create user in Supabase Auth with Gmail as primary email
    const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: gmail,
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

    console.log('Auth user created successfully:', { userId, email: gmail });

    // CRITICAL FIX: Create profile with INSERT (not UPDATE)
    // The trigger on auth.users doesn't work in Supabase Cloud, so we must create profile explicitly
    console.log('Creating profile for new user:', userId);
    
    const { data: insertedProfile, error: profileInsertError } = await supabaseAdmin
      .from('profiles')
      .insert({
        user_id: userId,
        name: employeeName,
        email: gmail,
        crm_name: crmName,
        position: position || null,
        gmail_email: gmail,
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
            email: gmail,
            crm_name: crmName,
            position: position || null,
            gmail_email: gmail,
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

    // CRITICAL: Create user role with INSERT
    console.log('Creating user role:', { userId, role: newUserRole });
    
    const { error: roleInsertError } = await supabaseAdmin
      .from('user_roles')
      .insert({ user_id: userId, role: newUserRole });

    if (roleInsertError) {
      console.error('Role INSERT failed:', roleInsertError);
      
      // If insert fails due to duplicate, try update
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

    // VERIFICATION STEP: Confirm profile and role were created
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
      // Don't fail the whole operation, but log it
    } else {
      console.log('Role verified:', verifyRole);
    }

    // Send welcome email with credentials using Resend
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    let emailSent = false;
    
    if (resendApiKey) {
      const resend = new Resend(resendApiKey);
      
      try {
        const { error: emailError } = await resend.emails.send({
          from: '51Talk AssistHub <onboarding@resend.dev>',
          to: [gmail],
          subject: 'Welcome to 51Talk AssistHub - Your Login Credentials',
          html: `
            <!DOCTYPE html>
            <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 40px 20px; background-color: #f5f5f5;">
              <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; padding: 40px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                <h1 style="color: #f97316; margin: 0 0 20px 0; font-size: 24px;">Welcome to 51Talk AssistHub!</h1>
                <p style="color: #4a4a4a; margin: 0 0 24px 0; font-size: 16px; line-height: 1.5;">
                  Hello ${employeeName},<br><br>
                  Your account has been created. Here are your login credentials:
                </p>
                
                <div style="background: #f8f9fa; border-radius: 8px; padding: 24px; margin: 0 0 24px 0;">
                  <div style="margin-bottom: 16px;">
                    <p style="color: #666; margin: 0 0 4px 0; font-size: 12px; text-transform: uppercase;">Username (CRM Name)</p>
                    <p style="color: #1a1a1a; margin: 0; font-size: 18px; font-weight: bold; font-family: monospace;">${crmName}</p>
                  </div>
                  <div>
                    <p style="color: #666; margin: 0 0 4px 0; font-size: 12px; text-transform: uppercase;">Temporary Password</p>
                    <p style="color: #1a1a1a; margin: 0; font-size: 18px; font-weight: bold; font-family: monospace;">${temporaryPassword}</p>
                  </div>
                </div>

                <h3 style="color: #1a1a1a; margin: 0 0 12px 0; font-size: 16px;">First Login Instructions:</h3>
                <ol style="color: #4a4a4a; margin: 0 0 24px 0; padding-left: 20px; font-size: 14px; line-height: 1.8;">
                  <li>Go to <a href="https://assisthubvo.lovable.app/auth" style="color: #f97316;">assisthubvo.lovable.app/auth</a></li>
                  <li>Enter your CRM Name and temporary password</li>
                  <li>Create your new permanent password on first login</li>
                </ol>

                <div style="background: #fef3cd; border-radius: 8px; padding: 16px; margin: 0 0 24px 0;">
                  <p style="color: #856404; margin: 0; font-size: 14px;">
                    <strong>Password Requirements:</strong><br>
                    • At least 8 characters<br>
                    • One uppercase letter (A-Z)<br>
                    • One lowercase letter (a-z)<br>
                    • One number (0-9)<br>
                    • One special character (!@#$%^&*...)
                  </p>
                </div>

                <p style="color: #999; margin: 0; font-size: 12px; line-height: 1.5;">
                  If you did not expect this email or have questions, please contact your administrator.
                </p>
              </div>
            </body>
            </html>
          `,
        });

        if (emailError) {
          console.error('Welcome email send error:', emailError);
        } else {
          emailSent = true;
          console.log(`Welcome email sent to ${gmail}`);
        }
      } catch (emailErr) {
        console.error('Email send exception:', emailErr);
      }
    } else {
      console.warn('RESEND_API_KEY not configured - welcome email not sent');
    }

    // Log to admin_audit_log table
    const { error: auditError } = await supabaseAdmin
      .from('admin_audit_log')
      .insert({
        admin_id: auth.user!.id,
        action_type: 'create_user_credentials',
        target_type: 'user',
        target_id: userId,
        target_details: {
          email: gmail,
          crm_name: crmName,
          role: newUserRole,
          employee_name: employeeName,
          position: position || null,
          created_new: true,
          profile_verified: !!verifyProfile,
          role_verified: !!verifyRole
        }
      });

    if (auditError) {
      console.error('Audit log error:', auditError);
    }

    console.log('User created successfully:', { 
      email: gmail, 
      crmName, 
      role: newUserRole, 
      createdBy: auth.user?.id,
      emailSent,
      profileVerified: !!verifyProfile,
      roleVerified: !!verifyRole
    });

    // Mask email for response
    const emailParts = gmail.split('@');
    const maskedEmail = emailParts[0].substring(0, 2) + '****@' + emailParts[1];

    return new Response(
      JSON.stringify({
        success: true,
        message: emailSent 
          ? `Credentials created and sent to ${maskedEmail}`
          : 'Credentials created successfully',
        emailSent,
        maskedEmail,
        temporaryPassword,
        crmName,
        loginUrl: 'https://assisthubvo.lovable.app/auth'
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
