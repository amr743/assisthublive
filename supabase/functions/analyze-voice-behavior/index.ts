import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const LOVABLE_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";

const VOICE_BEHAVIOR_PROMPT = `You are a Customer Experience AI Analyst for 51Talk. Analyze the call transcript to provide comprehensive voice behavior and satisfaction analysis.

Analyze and return JSON with these fields:

{
  "customer_tone_trajectory": [
    { "segment": "opening", "emotion": "neutral|frustrated|happy|angry|confused", "intensity": 0-10 },
    { "segment": "middle", "emotion": "...", "intensity": 0-10 },
    { "segment": "closing", "emotion": "...", "intensity": 0-10 }
  ],
  "customer_behavior_type": "cooperative|confrontational|passive|demanding|mixed",
  "customer_emotion_summary": "2-3 sentence summary of customer emotional journey",
  "agent_warmth_score": 0-100,
  "agent_patience_score": 0-100,
  "agent_professionalism_score": 0-100,
  "agent_proactiveness_score": 0-100,
  "agent_attitude_summary": "2-3 sentence summary of agent attitude and behavior",
  "service_satisfaction_score": 0-100,
  "platform_satisfaction_score": 0-100,
  "overall_experience_score": 0-100,
  "verbatim_feedback": [
    { "quote": "exact customer words", "sentiment": "positive|negative|neutral", "topic": "service|platform|teacher|content" }
  ],
  "risk_classification": "high|medium|low",
  "churn_risk": "high|medium|low",
  "ai_report_summary": "4-5 sentence comprehensive analysis summary",
  "ai_recommendations": [
    { "category": "agent_training|process_improvement|platform_feedback|retention", "recommendation": "specific actionable recommendation", "priority": "high|medium|low" }
  ]
}

Scoring Guidelines:
- Service satisfaction: How well did the agent handle the customer's needs?
- Platform satisfaction: Does the customer express satisfaction/dissatisfaction with 51Talk itself?
- Overall experience: Combined weighted score (60% service + 40% platform)
- Churn risk: Based on frustration level, unresolved issues, and negative sentiment`;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Authentication required' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const userClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? ''
    );
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await userClient.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const { transcription, agentId, customerId, callAuditId, agentCrmName, customerName, studentId, callType } = await req.json();

    if (!transcription || !agentId) {
      return new Response(JSON.stringify({ error: 'transcription and agentId are required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log(`Analyzing voice behavior for agent ${agentId}, audit ${callAuditId}`);

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const response = await fetch(LOVABLE_GATEWAY, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: VOICE_BEHAVIOR_PROMPT },
          { role: "user", content: `Analyze this call transcript:\n\nAGENT: ${agentCrmName || 'Unknown'}\nCUSTOMER: ${customerName || 'Unknown'}\nCALL TYPE: ${callType || 'customer_service'}\n\nTRANSCRIPT:\n${transcription}` }
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited, please try again later" }), {
          status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted" }), {
          status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      throw new Error(`AI error: ${response.status}`);
    }

    const aiData = await response.json();
    let result;
    try {
      result = JSON.parse(aiData.choices?.[0]?.message?.content || "{}");
    } catch {
      result = {};
    }

    // Save to database
    const adminClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const { data: record, error: insertError } = await adminClient
      .from('voice_behavior_analysis')
      .insert({
        call_audit_id: callAuditId || null,
        agent_id: agentId,
        customer_id: customerId || null,
        customer_name: customerName || null,
        student_id: studentId || null,
        agent_crm_name: agentCrmName || null,
        call_type: callType || 'customer_service',
        customer_tone_trajectory: result.customer_tone_trajectory || [],
        customer_behavior_type: result.customer_behavior_type || 'unknown',
        customer_emotion_summary: result.customer_emotion_summary || '',
        agent_warmth_score: result.agent_warmth_score || 0,
        agent_patience_score: result.agent_patience_score || 0,
        agent_professionalism_score: result.agent_professionalism_score || 0,
        agent_proactiveness_score: result.agent_proactiveness_score || 0,
        agent_attitude_summary: result.agent_attitude_summary || '',
        service_satisfaction_score: result.service_satisfaction_score || 0,
        platform_satisfaction_score: result.platform_satisfaction_score || 0,
        overall_experience_score: result.overall_experience_score || 0,
        verbatim_feedback: result.verbatim_feedback || [],
        risk_classification: result.risk_classification || 'low',
        churn_risk: result.churn_risk || 'low',
        ai_report_summary: result.ai_report_summary || '',
        ai_recommendations: result.ai_recommendations || [],
        analyzed_by: user.id
      })
      .select('id')
      .single();

    if (insertError) {
      console.error("Failed to save voice behavior analysis:", insertError);
      throw new Error(`Save failed: ${insertError.message}`);
    }

    console.log(`Voice behavior analysis saved: ${record.id}`);

    return new Response(JSON.stringify({ 
      success: true, 
      id: record.id, 
      analysis: result 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error("analyze-voice-behavior error:", error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Unknown error' 
    }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
