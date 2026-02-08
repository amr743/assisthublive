import { serve } from "https://deno.land/std@0.208.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";
import { Resend } from "https://esm.sh/resend@4.0.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { requestId, userId, reason } = await req.json();

    if (!requestId || !userId) {
      throw new Error('Missing required fields: requestId and userId');
    }

    // Create Supabase admin client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    // Get user profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('name, email, crm_name, gmail_email')
      .eq('user_id', userId)
      .single();

    if (profileError || !profile) {
      console.error('Error fetching profile:', profileError);
      throw new Error('User profile not found');
    }

    console.log('Password reset requested for:', { name: profile.name, email: profile.email });

    // Get admin emails (users with admin role)
    const { data: adminRoles, error: rolesError } = await supabase
      .from('user_roles')
      .select('user_id')
      .eq('role', 'admin');

    if (rolesError) {
      console.error('Error fetching admin roles:', rolesError);
      throw new Error('Failed to fetch admin roles');
    }

    const adminUserIds = adminRoles?.map(r => r.user_id) || [];
    
    if (adminUserIds.length === 0) {
      console.log('No admins found, skipping email notification');
      return new Response(
        JSON.stringify({ success: true, message: 'Request created but no admins to notify' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get admin gmail emails
    const { data: adminProfiles, error: adminProfilesError } = await supabase
      .from('profiles')
      .select('gmail_email, email')
      .in('user_id', adminUserIds);

    if (adminProfilesError) {
      console.error('Error fetching admin profiles:', adminProfilesError);
      throw new Error('Failed to fetch admin profiles');
    }

    const adminEmails = adminProfiles
      ?.map(p => p.gmail_email || p.email)
      .filter(Boolean) as string[];

    if (adminEmails.length === 0) {
      console.log('No admin emails found, skipping notification');
      return new Response(
        JSON.stringify({ success: true, message: 'Request created but no admin emails configured' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Initialize Resend
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    if (!resendApiKey) {
      console.error('RESEND_API_KEY not configured');
      return new Response(
        JSON.stringify({ success: true, message: 'Request created but email service not configured' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const resend = new Resend(resendApiKey);

    // Generate email HTML
    const emailHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #FFD700 0%, #0066CC 100%); color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
            .info-box { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #FFD700; }
            .label { font-weight: bold; color: #666; }
            .value { color: #333; }
            .footer { text-align: center; margin-top: 20px; font-size: 12px; color: #666; }
            .button { display: inline-block; padding: 12px 24px; background: #0066CC; color: white; text-decoration: none; border-radius: 6px; margin: 10px 5px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>🔐 Password Reset Request</h1>
            </div>
            <div class="content">
              <p>A password reset has been requested for the following user:</p>
              
              <div class="info-box">
                <p><span class="label">Name:</span> <span class="value">${profile.name}</span></p>
                <p><span class="label">System Email:</span> <span class="value">${profile.email}</span></p>
                <p><span class="label">CRM Name:</span> <span class="value">${profile.crm_name || 'N/A'}</span></p>
                <p><span class="label">Reason:</span> <span class="value">${reason || 'Not specified'}</span></p>
                <p><span class="label">Requested:</span> <span class="value">${new Date().toISOString()}</span></p>
              </div>
              
              <p>Please review this request in the Credentials Management section of the Admin Dashboard.</p>
              
              <p style="text-align: center; margin-top: 30px;">
                <a href="https://assisthublive.lovable.app/admin" class="button">
                  Review in Credentials OS
                </a>
              </p>
              
              <div class="footer">
                <p>This is an automated notification from 51Talk AssistHub.</p>
                <p>Request ID: ${requestId}</p>
              </div>
            </div>
          </div>
        </body>
      </html>
    `;

    // Send email to all admins
    console.log('Sending notification to admins:', adminEmails);
    
    const emailResponse = await resend.emails.send({
      from: '51Talk AssistHub <noreply@assisthub.live>',
      to: adminEmails,
      subject: `Password Reset Request - ${profile.name}`,
      html: emailHtml,
    });

    console.log('Email sent successfully:', emailResponse);

    // Log the credential operation
    await supabase.from('credential_logs').insert({
      action_type: 'password_reset_requested',
      performed_by: userId,
      target_email: profile.email,
      target_crm_name: profile.crm_name,
      details: { request_id: requestId, reason: reason || null, admins_notified: adminEmails.length },
    });

    return new Response(
      JSON.stringify({ success: true, emailsSent: adminEmails.length }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    console.error('Error in request-password-reset:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
