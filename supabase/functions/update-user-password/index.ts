import { serve } from "https://deno.land/std@0.208.0/http/server.ts";
import { authenticateRequest, authErrorResponse } from "../_shared/auth.ts";
import { getAdminClient, logAdminOperation } from "../_shared/admin-service.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // AUTHENTICATION CHECK
    const auth = await authenticateRequest(req);
    if (auth.error) {
      console.error('Auth failed for update-user-password:', auth.error);
      return authErrorResponse(auth.error);
    }

    const userId = auth.user!.id;
    console.log('Password update request from user:', userId);

    const { newPassword } = await req.json();

    // VALIDATION
    if (!newPassword || typeof newPassword !== 'string') {
      return new Response(
        JSON.stringify({ success: false, message: 'New password is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Password strength validation
    const validationErrors: string[] = [];
    if (newPassword.length < 8) validationErrors.push('at least 8 characters');
    if (!/[A-Z]/.test(newPassword)) validationErrors.push('one uppercase letter');
    if (!/[a-z]/.test(newPassword)) validationErrors.push('one lowercase letter');
    if (!/[0-9]/.test(newPassword)) validationErrors.push('one number');
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(newPassword)) validationErrors.push('one special character');

    if (validationErrors.length > 0) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          message: `Password must contain: ${validationErrors.join(', ')}` 
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get admin client
    const { client: supabaseAdmin, error: adminError, tokenSource } = getAdminClient();
    
    if (adminError || !supabaseAdmin) {
      console.error('Failed to initialize admin client:', adminError);
      return new Response(
        JSON.stringify({ success: false, message: 'Admin service unavailable. Please try again later.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    logAdminOperation('update_user_password', userId, { tokenSource });

    // Update password via admin API
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
      userId,
      { password: newPassword }
    );

    if (updateError) {
      console.error('Password update error:', updateError);
      return new Response(
        JSON.stringify({ success: false, message: 'Failed to update password. Please try again.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Password updated successfully, clearing must_reset_password flag');

    // Clear must_reset_password flag
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .update({ must_reset_password: false })
      .eq('user_id', userId);

    if (profileError) {
      console.error('Profile update error (non-critical):', profileError);
      // Don't fail -- password is already changed
    }

    // Get user email for audit log
    const { data: userProfile } = await supabaseAdmin
      .from('profiles')
      .select('email, name')
      .eq('user_id', userId)
      .single();

    // Log to admin_audit_log
    await supabaseAdmin
      .from('admin_audit_log')
      .insert({
        admin_id: userId,
        action_type: 'update_user_password',
        target_type: 'user',
        target_id: userId,
        target_details: {
          self_service: true,
          email: userProfile?.email || 'unknown',
          name: userProfile?.name || 'unknown'
        }
      });

    console.log('Password updated and audit logged for user:', userId);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Password updated successfully'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Update password error:', error);
    const message = error instanceof Error ? error.message : 'Failed to update password';
    return new Response(
      JSON.stringify({ success: false, message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
