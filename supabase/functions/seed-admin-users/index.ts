import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { hashSync } from "https://deno.land/x/bcrypt@v0.4.1/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Admin users to create
const ADMIN_USERS = [
  {
    employeeName: 'Allam Rafat',
    crmName: 'EGSS-allam',
    email: 'allam@51talk.com',
    phone: '+201210877426',
    position: 'System Administrator'
  },
  {
    employeeName: 'Amr Wael',
    crmName: 'EG-ADM',
    email: 'amrwael@51talk.com',
    phone: '+201211814972',
    position: 'System Administrator'
  }
];

// Generate a secure random password
function generateSecurePassword(length: number = 16): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => chars[byte % chars.length]).join('');
}

// Generate a unique admin key
function generateAdminKey(): string {
  const prefix = 'admin';
  const randomPart = crypto.randomUUID().slice(0, 8);
  return `${prefix}-${randomPart}`;
}

// Direct admin client creation (bypassing shared module)
function createAdminClient() {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const adminToken = Deno.env.get('ghhhh');
  
  console.log('Token availability:', {
    hasUrl: !!supabaseUrl,
    hasServiceRole: !!serviceRoleKey,
    hasGhhhh: !!adminToken,
    serviceRoleLen: serviceRoleKey?.length || 0,
    ghhhhLen: adminToken?.length || 0
  });
  
  if (!supabaseUrl) {
    return { client: null, error: 'SUPABASE_URL not set' };
  }
  
  // Use whichever token is available (relaxed validation for prototype)
  const token = serviceRoleKey || adminToken;
  if (!token || token.length < 10) {
    return { client: null, error: 'No valid admin token available' };
  }
  
  try {
    const client = createClient(supabaseUrl, token, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
    return { client, error: null };
  } catch (err) {
    return { client: null, error: String(err) };
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get admin client using direct creation
    const { client: supabaseAdmin, error: adminError } = createAdminClient();
    
    if (adminError || !supabaseAdmin) {
      console.error('Failed to initialize admin client:', adminError);
      return new Response(
        JSON.stringify({ success: false, message: 'Admin service unavailable' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    console.log('Admin client initialized, seeding admin users...');

    const results: Array<{
      email: string;
      crmName: string;
      temporaryPassword: string;
      adminKey: string;
      status: string;
    }> = [];

    // First, clean up the generic system admin if it exists
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
    const systemAdmin = existingUsers?.users?.find((u: { email?: string }) => u.email === 'admin@51talk-quality.system');
    
    if (systemAdmin) {
      // Delete the generic system admin
      await supabaseAdmin.auth.admin.deleteUser(systemAdmin.id);
      console.log('Removed generic system admin account');
    }

    for (const admin of ADMIN_USERS) {
      try {
        // Check if user already exists
        const existingUser = existingUsers?.users?.find((u: { email?: string }) => u.email === admin.email);
        
        if (existingUser) {
          console.log(`User ${admin.email} already exists, updating...`);
          
          // Generate new temporary password
          const temporaryPassword = generateSecurePassword();
          
          // Update the user's password
          await supabaseAdmin.auth.admin.updateUserById(existingUser.id, {
            password: temporaryPassword,
            user_metadata: { name: admin.employeeName, crm_name: admin.crmName }
          });
          
          // Update profile
          await supabaseAdmin
            .from('profiles')
            .update({
              name: admin.employeeName,
              crm_name: admin.crmName,
              fiftyone_email: admin.email,
              phone_number: admin.phone,
              position: admin.position,
              must_reset_password: true
            })
            .eq('user_id', existingUser.id);
          
          // Ensure admin role
          await supabaseAdmin
            .from('user_roles')
            .upsert({ user_id: existingUser.id, role: 'admin' }, { onConflict: 'user_id' });
          
          // Generate individual admin key
          const adminKey = generateAdminKey();
          const keyHash = hashSync(adminKey);
          
          // Check if user already has a linked admin key
          const { data: existingKey } = await supabaseAdmin
            .from('admin_keys')
            .select('id')
            .eq('linked_user_id', existingUser.id)
            .single();
          
          if (existingKey) {
            // Update existing key
            await supabaseAdmin
              .from('admin_keys')
              .update({ key_hash: keyHash, is_active: true })
              .eq('id', existingKey.id);
          } else {
            // Create new admin key linked to this user
            await supabaseAdmin
              .from('admin_keys')
              .insert({
                key_hash: keyHash,
                linked_user_id: existingUser.id,
                is_active: true
              });
          }
          
          results.push({
            email: admin.email,
            crmName: admin.crmName,
            temporaryPassword,
            adminKey,
            status: 'updated'
          });
          
        } else {
          // Create new user
          const temporaryPassword = generateSecurePassword();
          
          const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
            email: admin.email,
            password: temporaryPassword,
            email_confirm: true,
            user_metadata: { name: admin.employeeName, crm_name: admin.crmName }
          });
          
          if (createError) throw createError;
          
          const userId = newUser?.user?.id;
          if (!userId) throw new Error('Failed to create user');
          
          // Update profile with additional fields
          await supabaseAdmin
            .from('profiles')
            .update({
              name: admin.employeeName,
              crm_name: admin.crmName,
              fiftyone_email: admin.email,
              phone_number: admin.phone,
              position: admin.position,
              must_reset_password: true
            })
            .eq('user_id', userId);
          
          // Set admin role
          await supabaseAdmin
            .from('user_roles')
            .update({ role: 'admin' })
            .eq('user_id', userId);
          
          // Generate individual admin key for this user
          const adminKey = generateAdminKey();
          const keyHash = hashSync(adminKey);
          
          // Create admin key linked to this user
          await supabaseAdmin
            .from('admin_keys')
            .insert({
              key_hash: keyHash,
              linked_user_id: userId,
              is_active: true
            });
          
          results.push({
            email: admin.email,
            crmName: admin.crmName,
            temporaryPassword,
            adminKey,
            status: 'created'
          });
        }
        
        console.log(`Admin account processed: ${admin.email}`);
        
      } catch (userError) {
        console.error(`Error processing admin ${admin.email}:`, userError);
        results.push({
          email: admin.email,
          crmName: admin.crmName,
          temporaryPassword: '',
          adminKey: '',
          status: `error: ${userError instanceof Error ? userError.message : 'Unknown error'}`
        });
      }
    }

    // Deactivate the old shared admin key (admin4) if it exists and has no linked user
    await supabaseAdmin
      .from('admin_keys')
      .update({ is_active: false })
      .is('linked_user_id', null);

    console.log('Admin seeding completed at:', new Date().toISOString());

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Admin users seeded successfully',
        results,
        note: 'Each admin now has their own unique admin key. The shared key has been deactivated.'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Seed admin users error:', error);
    const message = error instanceof Error ? error.message : 'Failed to seed admin users';
    return new Response(
      JSON.stringify({ success: false, message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
