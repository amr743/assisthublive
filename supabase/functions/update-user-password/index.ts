import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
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
      return authErrorResponse(auth.error);
    }

    const userId = auth.user!.id;

    const { newPassword } = await req.json();

    // VALIDATION
    if (!newPassword || typeof newPassword !== 'string') {
      return new Response(
        JSON.stringify({ success: false, message: 'New password is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Password strength validation
    if (newPassword.length < 8) {
      return new Response(
        JSON.stringify({ success: false, message: 'Password must be at least 8 characters' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!/[A-Z]/.test(newPassword)) {
      return new Response(
        JSON.stringify({ success: false, message: 'Password must contain at least one uppercase letter' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!/[a-z]/.test(newPassword)) {
      return new Response(
        JSON.stringify({ success: false, message: 'Password must contain at least one lowercase letter' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!/[0-9]/.test(newPassword)) {
      return new Response(
        JSON.stringify({ success: false, message: 'Password must contain at least one number' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!/[!@#$%^&*(),.?":{}|<>]/.test(newPassword)) {
      return new Response(
        JSON.stringify({ success: false, message: 'Password must contain at least one special character (!@#$%^&*(),.?":{}|<>)' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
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
    
    logAdminOperation('update_user_password', userId, { tokenSource });

    // Update password
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
      userId,
      { password: newPassword }
    );

    if (updateError) {
      console.error('Password update error:', updateError);
      throw updateError;
    }

    // Clear must_reset_password flag
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .update({ must_reset_password: false })
      .eq('user_id', userId);

    if (profileError) {
      console.error('Profile update error:', profileError);
      // Don't throw here, password is already updated
    }

    // Get user email for audit log
    const { data: userEmail } = await supabaseAdmin
      .from('profiles')
      .select('email')
      .eq('user_id', userId)
      .single();

    // Log to admin_audit_log (self-service password change)
    await supabaseAdmin
      .from('admin_audit_log')
      .insert({
        admin_id: userId,
        action_type: 'update_user_password',
        target_type: 'user',
        target_id: userId,
        target_details: {
          self_service: true,
          email: userEmail?.email || 'unknown'
        }
      });

    console.log('Password updated successfully for user:', userId);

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
