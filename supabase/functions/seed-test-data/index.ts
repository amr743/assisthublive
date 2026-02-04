import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

interface TestUser {
  email: string;
  name: string;
  role: string;
  crmName: string;
}

const TEST_TEAM_ID = '11111111-1111-1111-1111-111111111111';
const TEST_PASSWORD = 'TestPassword123!';

const TEST_USERS: TestUser[] = [
  { email: 'agent1@test.local', name: 'Test Agent One', role: 'agent', crmName: 'Agent_01' },
  { email: 'agent2@test.local', name: 'Test Agent Two', role: 'agent', crmName: 'Agent_02' },
  { email: 'agent3@test.local', name: 'Test Agent Three', role: 'agent', crmName: 'Agent_03' },
  { email: 'senior1@test.local', name: 'Test Senior Agent', role: 'senior_agent', crmName: 'Senior_01' },
  { email: 'tl1@test.local', name: 'Test Team Leader', role: 'team_leader', crmName: 'TL_01' },
];

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Create admin client with service role key
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );

    // Optional: Check if caller is authorized (for production use)
    const authHeader = req.headers.get('Authorization');
    if (authHeader) {
      const token = authHeader.replace('Bearer ', '');
      const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
      
      if (!authError && user) {
        // Check if user has admin role
        const { data: roleData } = await supabaseAdmin
          .from('user_roles')
          .select('role')
          .eq('user_id', user.id)
          .single();
        
        if (roleData?.role !== 'admin') {
          console.log('Non-admin user attempted to seed data');
          // For testing, we'll allow it - in production, return 403
        }
      }
    }

    console.log('Starting test data seeding...');
    const results: { user: string; status: string; error?: string }[] = [];

    // Step 1: Create test team if it doesn't exist
    const { data: existingTeam } = await supabaseAdmin
      .from('teams')
      .select('id')
      .eq('id', TEST_TEAM_ID)
      .single();

    if (!existingTeam) {
      const { error: teamError } = await supabaseAdmin
        .from('teams')
        .insert({
          id: TEST_TEAM_ID,
          name: 'Alpha Team (Test)'
        });
      
      if (teamError) {
        console.error('Error creating team:', teamError);
        return new Response(
          JSON.stringify({ error: 'Failed to create test team', details: teamError.message }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      console.log('Created test team: Alpha Team');
    } else {
      console.log('Test team already exists');
    }

    // Step 2: Create each test user
    for (const testUser of TEST_USERS) {
      try {
        console.log(`Processing user: ${testUser.email}`);
        
        // Check if user already exists
        const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
        const existingUser = existingUsers?.users?.find(u => u.email === testUser.email);
        
        let userId: string;
        
        if (existingUser) {
          console.log(`User ${testUser.email} already exists`);
          userId = existingUser.id;
          results.push({ user: testUser.email, status: 'already_exists' });
        } else {
          // Create auth user
          const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
            email: testUser.email,
            password: TEST_PASSWORD,
            email_confirm: true, // Auto-confirm for testing
            user_metadata: {
              name: testUser.name,
              is_test_user: true
            }
          });
          
          if (authError) {
            console.error(`Error creating auth user ${testUser.email}:`, authError);
            results.push({ user: testUser.email, status: 'error', error: authError.message });
            continue;
          }
          
          userId = authData.user.id;
          console.log(`Created auth user: ${testUser.email} with ID: ${userId}`);
          results.push({ user: testUser.email, status: 'created' });
        }

        // Ensure profile exists with team assignment
        const { data: existingProfile } = await supabaseAdmin
          .from('profiles')
          .select('id')
          .eq('user_id', userId)
          .single();

        if (!existingProfile) {
          const { error: profileError } = await supabaseAdmin
            .from('profiles')
            .insert({
              user_id: userId,
              name: testUser.name,
              email: testUser.email,
              crm_name: testUser.crmName,
              team_id: TEST_TEAM_ID
            });
          
          if (profileError) {
            console.error(`Error creating profile for ${testUser.email}:`, profileError);
          } else {
            console.log(`Created profile for: ${testUser.email}`);
          }
        } else {
          // Update existing profile with team
          await supabaseAdmin
            .from('profiles')
            .update({ 
              team_id: TEST_TEAM_ID,
              crm_name: testUser.crmName
            })
            .eq('user_id', userId);
          console.log(`Updated profile for: ${testUser.email}`);
        }

        // Ensure role exists
        const { data: existingRole } = await supabaseAdmin
          .from('user_roles')
          .select('id')
          .eq('user_id', userId)
          .single();

        if (!existingRole) {
          const { error: roleError } = await supabaseAdmin
            .from('user_roles')
            .insert({
              user_id: userId,
              role: testUser.role
            });
          
          if (roleError) {
            console.error(`Error creating role for ${testUser.email}:`, roleError);
          } else {
            console.log(`Created role ${testUser.role} for: ${testUser.email}`);
          }
        } else {
          // Update role if different
          await supabaseAdmin
            .from('user_roles')
            .update({ role: testUser.role })
            .eq('user_id', userId);
          console.log(`Updated role for: ${testUser.email}`);
        }

      } catch (userError) {
        console.error(`Unexpected error for ${testUser.email}:`, userError);
        results.push({ 
          user: testUser.email, 
          status: 'error', 
          error: userError instanceof Error ? userError.message : 'Unknown error' 
        });
      }
    }

    // Summary
    const created = results.filter(r => r.status === 'created').length;
    const existing = results.filter(r => r.status === 'already_exists').length;
    const errors = results.filter(r => r.status === 'error').length;

    console.log(`Seeding complete: ${created} created, ${existing} existing, ${errors} errors`);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Test data seeding complete`,
        summary: {
          created,
          already_exists: existing,
          errors
        },
        results,
        test_password: TEST_PASSWORD,
        test_team_id: TEST_TEAM_ID
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Seed test data error:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Failed to seed test data', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
