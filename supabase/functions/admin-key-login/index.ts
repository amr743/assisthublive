import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { adminKey } = await req.json();

    if (!adminKey) {
      return new Response(
        JSON.stringify({ success: false, message: 'Admin key is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Simple key validation - in production you'd use bcrypt
    // The key is 'admin4'
    const VALID_ADMIN_KEY = 'admin4';
    
    if (adminKey !== VALID_ADMIN_KEY) {
      return new Response(
        JSON.stringify({ success: false, message: 'Invalid admin key' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase admin client
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    // Check if admin user exists, if not create one
    const adminEmail = 'admin@51talk-quality.system';
    const adminPassword = 'Admin@51Talk2024!';

    // Try to get existing admin user
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
    let adminUser = existingUsers?.users?.find(u => u.email === adminEmail);

    if (!adminUser) {
      // Create admin user
      const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email: adminEmail,
        password: adminPassword,
        email_confirm: true,
        user_metadata: { name: 'System Admin' }
      });

      if (createError) {
        console.error('Error creating admin user:', createError);
        throw createError;
      }

      adminUser = newUser?.user;

      // Assign admin role
      if (adminUser) {
        await supabaseAdmin.from('user_roles').upsert({
          user_id: adminUser.id,
          role: 'admin'
        });
      }
    }

    // Log admin access
    console.log('Admin key login successful at:', new Date().toISOString());

    return new Response(
      JSON.stringify({
        success: true,
        email: adminEmail,
        tempToken: adminPassword,
        message: 'Admin authentication successful'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Admin key login error:', error);
    const message = error instanceof Error ? error.message : 'Authentication failed';
    return new Response(
      JSON.stringify({ success: false, message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
