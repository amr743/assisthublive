import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "https://esm.sh/resend@4.0.0";
import { hashSync, genSaltSync } from "https://deno.land/x/bcrypt@v0.4.1/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Generate cryptographically secure 6-digit OTP
function generateOTP(): string {
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  return String(array[0] % 1000000).padStart(6, '0');
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Get authorization header
    const authHeader = req.headers.get('Authorization');
    console.log('Auth header present:', !!authHeader);
    
    if (!authHeader) {
      console.error('No authorization header provided');
      return new Response(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase client with user's token
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    
    // Extract token from header
    const token = authHeader.replace('Bearer ', '');
    
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    // Verify user using token directly
    const { data: { user }, error: authError } = await userClient.auth.getUser(token);
    console.log('Auth result - user:', user?.id, 'error:', authError?.message);
    
    if (authError || !user) {
      console.error('Auth validation failed:', authError?.message || 'No user returned');
      return new Response(
        JSON.stringify({ error: 'Invalid session. Please log in again.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create admin client for database operations
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    // Get user's profile to find their Gmail email
    const { data: profile, error: profileError } = await adminClient
      .from('profiles')
      .select('gmail_email, name, must_reset_password')
      .eq('user_id', user.id)
      .single();

    if (profileError || !profile) {
      console.error('Profile fetch error:', profileError);
      return new Response(
        JSON.stringify({ error: 'Profile not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify user needs password reset
    if (!profile.must_reset_password) {
      return new Response(
        JSON.stringify({ error: 'Password reset not required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate email exists (allow any valid email, not just Gmail)
    if (!profile.gmail_email || !profile.gmail_email.includes('@')) {
      return new Response(
        JSON.stringify({ error: 'No valid email address configured for this account' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Rate limiting: Check recent OTP requests (max 3 per hour)
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { data: recentOtps, error: rateError } = await adminClient
      .from('password_reset_otp')
      .select('id')
      .eq('user_id', user.id)
      .gte('created_at', oneHourAgo);

    if (!rateError && recentOtps && recentOtps.length >= 3) {
      return new Response(
        JSON.stringify({ error: 'Too many OTP requests. Please wait before trying again.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Invalidate any existing unverified OTPs
    await adminClient
      .from('password_reset_otp')
      .delete()
      .eq('user_id', user.id)
      .eq('verified', false);

    // Generate OTP
    const otp = generateOTP();
    console.log(`Generated OTP for user ${user.id}: ${otp.substring(0, 2)}****`);

    // Hash OTP using bcrypt (sync version for Deno Deploy compatibility)
    const salt = genSaltSync(10);
    const otpHash = hashSync(otp, salt);

    // Store hashed OTP
    const { error: insertError } = await adminClient
      .from('password_reset_otp')
      .insert({
        user_id: user.id,
        otp_hash: otpHash,
        email_sent_to: profile.gmail_email,
        expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      });

    if (insertError) {
      console.error('OTP insert error:', insertError);
      return new Response(
        JSON.stringify({ error: 'Failed to generate verification code' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Send OTP via email using Resend
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    if (!resendApiKey) {
      console.error('RESEND_API_KEY not configured');
      return new Response(
        JSON.stringify({ error: 'Email service not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const resend = new Resend(resendApiKey);
    
    const { error: emailError } = await resend.emails.send({
      from: '51Talk AssistHub <noreply@assisthubvo.lovable.app>',
      to: [profile.gmail_email],
      subject: 'Your 51Talk AssistHub Verification Code',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 40px 20px; background-color: #f5f5f5;">
          <div style="max-width: 500px; margin: 0 auto; background: white; border-radius: 12px; padding: 40px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
            <h1 style="color: #f97316; margin: 0 0 20px 0; font-size: 24px;">51Talk AssistHub</h1>
            <h2 style="color: #1a1a1a; margin: 0 0 24px 0; font-size: 20px;">Password Reset Verification</h2>
            <p style="color: #4a4a4a; margin: 0 0 24px 0; font-size: 16px; line-height: 1.5;">
              Hello ${profile.name || 'there'},<br><br>
              Your one-time verification code is:
            </p>
            <div style="background: #f8f9fa; border-radius: 8px; padding: 24px; text-align: center; margin: 0 0 24px 0;">
              <span style="font-size: 36px; font-weight: bold; letter-spacing: 8px; color: #1a1a1a; font-family: monospace;">${otp}</span>
            </div>
            <p style="color: #666; margin: 0 0 16px 0; font-size: 14px; line-height: 1.5;">
              This code expires in <strong>15 minutes</strong>.
            </p>
            <p style="color: #999; margin: 0; font-size: 12px; line-height: 1.5;">
              If you did not request this code, please contact your administrator immediately.
            </p>
          </div>
        </body>
        </html>
      `,
    });

    if (emailError) {
      console.error('Email send error:', emailError);
      // Clean up the OTP record since email failed
      await adminClient
        .from('password_reset_otp')
        .delete()
        .eq('user_id', user.id)
        .eq('verified', false);
      
      return new Response(
        JSON.stringify({ error: 'Failed to send verification email' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`OTP email sent to ${profile.gmail_email} for user ${user.id}`);

    // Mask email for response
    const emailParts = profile.gmail_email.split('@');
    const maskedEmail = emailParts[0].substring(0, 2) + '****@' + emailParts[1];

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Verification code sent',
        email: maskedEmail,
        expiresIn: 15 * 60, // seconds
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in send-password-otp:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
