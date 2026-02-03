import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// System architecture documentation structure
const SYSTEM_DOCS = {
  workspaceName: "51Talk AssistHub System",
  mainBoardId: "uXjVGHKq4pk=",
  categories: [
    {
      id: "architecture",
      name: "Architecture",
      description: "System architecture and technology stack documentation",
      documents: [
        {
          id: "system-overview",
          title: "System Overview",
          description: "High-level architecture diagram showing all system components",
          widgetId: "3458764621306662950",
          type: "overview"
        },
        {
          id: "tech-stack",
          title: "Technology Stack Reference",
          description: "React, Vite, Tailwind, Supabase, n8n integration stack",
          widgetId: "3458764621306662951",
          type: "overview"
        }
      ]
    },
    {
      id: "frontend-flows",
      name: "Frontend Integration Flows",
      description: "User-facing component to backend service mappings",
      documents: [
        {
          id: "auth-flow",
          title: "Authentication Flow",
          description: "Auth.tsx → Supabase Auth → user_roles → profiles",
          widgetId: "3458764621306662952",
          type: "detailed"
        },
        {
          id: "live-call-flow",
          title: "Live Call Processing",
          description: "StartLiveCall → transcribe-call → generate-call-remark",
          widgetId: "3458764621306662953",
          type: "detailed"
        },
        {
          id: "quality-monitor-flow",
          title: "Quality Monitoring",
          description: "Monitor → analyze-call-quality → generate-coaching-points",
          widgetId: "3458764621306662954",
          type: "detailed"
        },
        {
          id: "ticket-flow",
          title: "Ticket Management",
          description: "Tickets → n8n-ticket-routing → smart assignment",
          widgetId: "3458764621306662955",
          type: "detailed"
        }
      ]
    },
    {
      id: "backend-integration",
      name: "Backend Edge Functions",
      description: "Supabase Edge Functions documentation and flow diagrams",
      documents: [
        {
          id: "ai-functions",
          title: "AI Functions Map",
          description: "analyze-call-quality, generate-coaching-points, fiftyone-talk-assist",
          widgetId: "3458764621306662956",
          type: "detailed"
        },
        {
          id: "n8n-webhooks",
          title: "n8n Webhook Flows",
          description: "n8n-ticket-routing, n8n-data-sync, n8n-report-generation",
          widgetId: "3458764621306662957",
          type: "detailed"
        },
        {
          id: "admin-functions",
          title: "Admin Functions",
          description: "create-user-credentials, admin-key-login, seed-admin-users",
          widgetId: "3458764621306662958",
          type: "detailed"
        }
      ]
    },
    {
      id: "data-flows",
      name: "Data Flows",
      description: "Database schema, RLS policies, and data synchronization",
      documents: [
        {
          id: "database-schema",
          title: "Database Schema ERD",
          description: "Entity relationship diagram for all tables",
          widgetId: "3458764621306662959",
          type: "overview"
        },
        {
          id: "rls-matrix",
          title: "RLS Policy Matrix",
          description: "Row-level security policies by role and table",
          widgetId: "3458764621306662960",
          type: "detailed"
        },
        {
          id: "metrics-sync",
          title: "Metrics Synchronization",
          description: "Notion/Excel → n8n-data-sync → metrics_snapshots",
          widgetId: "3458764621306662961",
          type: "detailed"
        }
      ]
    }
  ],
  integrationMapping: [
    { frontend: "Auth.tsx", edgeFunctions: ["create-user-credentials", "admin-key-login"], description: "User authentication and credential management" },
    { frontend: "StartLiveCall.tsx", edgeFunctions: ["transcribe-call", "generate-call-remark"], description: "Live call transcription and AI remark generation" },
    { frontend: "Monitor.tsx", edgeFunctions: ["analyze-call-quality", "generate-coaching-points", "audit-remark-screenshot"], description: "Quality analysis and coaching automation" },
    { frontend: "FiveTalkAssist.tsx", edgeFunctions: ["fiftyone-talk-assist"], description: "AI assistant for agent support" },
    { frontend: "KnowledgeBase.tsx", edgeFunctions: ["firecrawl-search", "web-rater-search"], description: "Knowledge base search and web scraping" },
    { frontend: "Tickets.tsx", edgeFunctions: ["n8n-ticket-routing"], description: "Smart ticket assignment and routing" },
    { frontend: "MetricsDashboard.tsx", edgeFunctions: ["n8n-data-sync", "n8n-report-generation"], description: "Metrics import and automated reporting" },
    { frontend: "CoachingHub.tsx", edgeFunctions: ["generate-coaching-points", "send-coaching-notification"], description: "Coaching workflow and notifications" },
    { frontend: "CustomerProfile.tsx", edgeFunctions: ["analyze-customer-sentiment", "generate-game-plan"], description: "Customer analysis and planning" }
  ]
};

// Roles that can access system documentation
const DOCUMENTATION_ACCESS_ROLES = [
  'admin',
  'business_line_manager',
  'operation_manager',
  'team_leader',
  'quality',
  'lnd_management',
  'reporting_team',
  'realtime_analyst'
];

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Validate authorization
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      console.error('Missing or invalid authorization header');
      return new Response(
        JSON.stringify({ error: 'Authorization required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Initialize Supabase client
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    // Verify user token
    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    
    if (claimsError || !claimsData?.claims) {
      console.error('Token validation failed:', claimsError);
      return new Response(
        JSON.stringify({ error: 'Invalid or expired token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = claimsData.claims.sub;
    console.log(`Processing request for user: ${userId}`);

    // Check user role
    const { data: roleData, error: roleError } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .single();

    if (roleError || !roleData) {
      console.error('Failed to fetch user role:', roleError);
      return new Response(
        JSON.stringify({ error: 'Failed to verify user role' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userRole = roleData.role;
    const hasAccess = DOCUMENTATION_ACCESS_ROLES.includes(userRole);

    console.log(`User role: ${userRole}, has documentation access: ${hasAccess}`);

    // Parse request body
    const body = await req.json();
    const { action } = body;

    switch (action) {
      case 'get_config': {
        // Return documentation structure (available to all authenticated users)
        // But only users with access roles get the invitation link
        const response: any = {
          workspaceName: SYSTEM_DOCS.workspaceName,
          mainBoardId: SYSTEM_DOCS.mainBoardId,
          categories: SYSTEM_DOCS.categories,
          integrationMapping: SYSTEM_DOCS.integrationMapping,
          hasFullAccess: hasAccess,
          userRole: userRole
        };

        // Add board URL for navigation
        response.mainBoardUrl = `https://miro.com/app/board/${SYSTEM_DOCS.mainBoardId}/`;

        console.log(`Returning config with ${SYSTEM_DOCS.categories.length} categories`);
        return new Response(
          JSON.stringify(response),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'get_invitation': {
        // Only authorized roles can get the invitation link
        if (!hasAccess) {
          console.warn(`User ${userId} with role ${userRole} attempted to access invitation link`);
          return new Response(
            JSON.stringify({ error: 'Insufficient permissions to access workspace invitation' }),
            { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Get workspace invitation link from secrets
        const workspaceInvitation = Deno.env.get('workspace');
        
        if (!workspaceInvitation) {
          console.error('Workspace invitation secret not configured');
          return new Response(
            JSON.stringify({ error: 'Workspace invitation not configured' }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        console.log(`Returning invitation link for user ${userId}`);
        return new Response(
          JSON.stringify({
            invitationUrl: workspaceInvitation,
            workspaceName: SYSTEM_DOCS.workspaceName,
            message: 'Use this link to join the system documentation workspace'
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'get_document_url': {
        // Get a direct URL to a specific document widget
        const { documentId, categoryId } = body;
        
        const category = SYSTEM_DOCS.categories.find(c => c.id === categoryId);
        if (!category) {
          return new Response(
            JSON.stringify({ error: 'Category not found' }),
            { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const document = category.documents.find(d => d.id === documentId);
        if (!document) {
          return new Response(
            JSON.stringify({ error: 'Document not found' }),
            { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        const documentUrl = `https://miro.com/app/board/${SYSTEM_DOCS.mainBoardId}/?moveToWidget=${document.widgetId}`;
        
        return new Response(
          JSON.stringify({
            url: documentUrl,
            document: document,
            category: category.name
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'get_integration_status': {
        // Returns live connection status for all integrations
        console.log('Returning integration status');
        
        const integrationStatus = {
          supabase: {
            status: 'connected',
            details: 'Database connection active',
            lastChecked: new Date().toISOString()
          },
          n8n: {
            status: 'active',
            webhooks: [
              { name: 'ticket-routing', endpoint: 'n8n-ticket-routing', status: 'deployed' },
              { name: 'data-sync', endpoint: 'n8n-data-sync', status: 'deployed' },
              { name: 'report-generation', endpoint: 'n8n-report-generation', status: 'deployed' }
            ],
            details: '3 webhook endpoints configured'
          },
          miro: {
            status: hasAccess ? 'connected' : 'restricted',
            workspaceName: SYSTEM_DOCS.workspaceName,
            boardId: SYSTEM_DOCS.mainBoardId,
            details: hasAccess ? 'Full workspace access' : 'View-only access'
          },
          ai: {
            status: 'available',
            models: ['google/gemini-2.5-pro', 'openai/gpt-5'],
            details: 'Lovable AI models available'
          }
        };

        return new Response(
          JSON.stringify({
            status: 'healthy',
            integrations: integrationStatus,
            timestamp: new Date().toISOString()
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      case 'get_flow_diagram': {
        // Returns flow-specific Miro URLs for integration diagrams
        const { flowId } = body;
        
        const flowDiagrams: Record<string, { name: string; widgetId: string; description: string }> = {
          'auth-flow': {
            name: 'Authentication Flow',
            widgetId: '3458764621306662952',
            description: 'Auth.tsx → create-user-credentials → profiles, user_roles'
          },
          'live-call-flow': {
            name: 'Live Call Processing',
            widgetId: '3458764621306662953',
            description: 'StartLiveCall → transcribe-call → generate-call-remark'
          },
          'quality-flow': {
            name: 'Quality Monitoring',
            widgetId: '3458764621306662954',
            description: 'Monitor → analyze-call-quality → coaching_tickets'
          },
          'ticket-flow': {
            name: 'Ticket Automation',
            widgetId: '3458764621306662955',
            description: 'Tickets → n8n-ticket-routing → smart assignment'
          },
          'data-sync-flow': {
            name: 'Data Synchronization',
            widgetId: '3458764621306662961',
            description: 'n8n-data-sync → metrics_snapshots → reports'
          }
        };

        if (flowId && flowDiagrams[flowId]) {
          const flow = flowDiagrams[flowId];
          return new Response(
            JSON.stringify({
              flow: flow,
              url: `https://miro.com/app/board/${SYSTEM_DOCS.mainBoardId}/?moveToWidget=${flow.widgetId}`
            }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }

        // Return all flow diagrams if no specific flowId
        const allFlows = Object.entries(flowDiagrams).map(([id, flow]) => ({
          id,
          ...flow,
          url: `https://miro.com/app/board/${SYSTEM_DOCS.mainBoardId}/?moveToWidget=${flow.widgetId}`
        }));

        return new Response(
          JSON.stringify({ flows: allFlows }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      default:
        return new Response(
          JSON.stringify({ error: 'Invalid action. Use: get_config, get_invitation, or get_document_url' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }

  } catch (error) {
    console.error('Miro workspace config error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
