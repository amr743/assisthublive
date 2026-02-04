import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { compareSync } from "https://deno.land/x/bcrypt@v0.4.1/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Get authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse request body
    const { otp } = await req.json();
    
    if (!otp || typeof otp !== 'string' || otp.length !== 6 || !/^\d{6}$/.test(otp)) {
      return new Response(
        JSON.stringify({ error: 'Invalid verification code format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase clients
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    // Verify user session
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid session' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create admin client for database operations
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);

    // Get the most recent unverified OTP for this user
    const { data: otpRecord, error: fetchError } = await adminClient
      .from('password_reset_otp')
      .select('*')
      .eq('user_id', user.id)
      .eq('verified', false)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (fetchError || !otpRecord) {
      return new Response(
        JSON.stringify({ error: 'No pending verification code found. Please request a new one.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if OTP has expired
    if (new Date(otpRecord.expires_at) < new Date()) {
      // Delete expired OTP
      await adminClient
        .from('password_reset_otp')
        .delete()
        .eq('id', otpRecord.id);
      
      return new Response(
        JSON.stringify({ error: 'Verification code has expired. Please request a new one.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check attempt limit
    if (otpRecord.attempts >= 3) {
      // Delete OTP after too many attempts
      await adminClient
        .from('password_reset_otp')
        .delete()
        .eq('id', otpRecord.id);
      
      return new Response(
        JSON.stringify({ error: 'Too many failed attempts. Please request a new verification code.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify OTP using bcrypt (sync version for Deno Deploy compatibility)
    const isValid = compareSync(otp, otpRecord.otp_hash);

    if (!isValid) {
      // Increment attempt counter
      await adminClient
        .from('password_reset_otp')
        .update({ attempts: otpRecord.attempts + 1 })
        .eq('id', otpRecord.id);

      const remainingAttempts = 2 - otpRecord.attempts;
      
      // Add delay on failed attempts to further mitigate brute force
      // Exponential backoff: 1s, 2s, 4s based on attempt number
      const delayMs = Math.min(1000 * Math.pow(2, otpRecord.attempts), 4000);
      await new Promise(resolve => setTimeout(resolve, delayMs));
      
      console.log(`Failed OTP verification attempt ${otpRecord.attempts + 1}/3 for user ${user.id}`);
      
      return new Response(
        JSON.stringify({ 
          error: 'Incorrect verification code',
          remainingAttempts: remainingAttempts > 0 ? remainingAttempts : 0
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Mark OTP as verified
    await adminClient
      .from('password_reset_otp')
      .update({ verified: true })
      .eq('id', otpRecord.id);

    console.log(`OTP verified successfully for user ${user.id}`);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Verification successful',
        verified: true,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in verify-password-otp:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
