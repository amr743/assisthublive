import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";
import { encode as base64Encode } from "https://deno.land/std@0.168.0/encoding/base64.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const LOVABLE_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const OPENAI_API = "https://api.openai.com/v1/chat/completions";

async function callAI(messages: any[], options: { response_format?: any; temperature?: number; max_tokens?: number } = {}) {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  const OPENAI_API_KEY = Deno.env.get("assisthub");

  if (LOVABLE_API_KEY) {
    try {
      const response = await fetch(LOVABLE_GATEWAY, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: options.max_tokens && options.max_tokens > 2000 ? "google/gemini-2.5-flash" : "google/gemini-3-flash-preview",
          messages,
          response_format: options.response_format,
          temperature: options.temperature,
        }),
      });

      if (response.ok) return await response.json();
      if (response.status !== 429 && response.status !== 402) {
        throw new Error(`AI error: ${response.status}`);
      }
      console.log("Lovable AI rate limited, trying fallback...");
    } catch (error) {
      if (!OPENAI_API_KEY) throw error;
      console.error("Lovable AI error, trying fallback:", error);
    }
  }

  if (!OPENAI_API_KEY) throw new Error("AI service unavailable");

  const response = await fetch(OPENAI_API, {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o",
      messages,
      response_format: options.response_format,
      temperature: options.temperature,
    }),
  });

  if (!response.ok) throw new Error(`OpenAI error: ${response.status}`);
  return await response.json();
}

function getAdminClient() {
  return createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

async function fetchKBContext(adminClient: any) {
  const { data: attributes } = await adminClient
    .from('quality_attributes')
    .select('id, name, description, category, weight, is_active, kb_article_id')
    .eq('is_active', true)
    .order('category')
    .order('sort_order');

  if (!attributes || attributes.length === 0) {
    return '';
  }

  const kbArticleIds = attributes
    .filter((a: any) => a.kb_article_id)
    .map((a: any) => a.kb_article_id);

  let kbArticles: any[] = [];
  if (kbArticleIds.length > 0) {
    const { data } = await adminClient
      .from('knowledge_articles')
      .select('id, title, summary, content, article_number')
      .in('id', kbArticleIds)
      .eq('is_published', true);
    kbArticles = data || [];
  }

  const byCategory: Record<string, any[]> = {};
  for (const attr of attributes) {
    if (!byCategory[attr.category]) byCategory[attr.category] = [];
    byCategory[attr.category].push(attr);
  }

  let context = '\n\nQUALITY ATTRIBUTES FROM DATABASE:\n';
  for (const [category, attrs] of Object.entries(byCategory)) {
    context += `${category.toUpperCase()} (Weight: ${attrs[0]?.weight || 0}%): `;
    context += attrs.map((a: any) => a.name).join(', ') + '\n';
  }

  if (kbArticles.length > 0) {
    context += '\nKB GUIDELINES:\n';
    for (const article of kbArticles) {
      context += `[${article.article_number || 'KB'}] ${article.title}: ${(article.summary || article.content || '').substring(0, 800)}\n`;
    }
  }

  return context;
}

// Quality analysis system prompt (v2.2 framework + KB-aware + evidence_points)
function buildQualityPrompt(kbContext: string) {
  return `You are an AI Quality Analyst for 51Talk Adult LOB. Evaluate calls using Calibrated SOP Rules & Scoring Logic v2.2.

SCORING WEIGHTS: Soft Skills (50%), Process Compliance (30%), Forms Audit (10%), Sales & Self-Help (10%).

CARE Sequence (SS-CARE): Confirm→Acknowledge→Reassure→Explain. Must complete BEFORE solutions. +4 if followed, -4 if violated.
Discovery Rule of 3 (SS-DISC): ≥3 discovery questions before solutions. +2 Process +2 Soft if met, -3 if not.
Ownership (SS-OWN): State owner + timeline + log action. +3 Soft +1 Doc if all present, -3 if missing.
Empathy vs Sympathy (SS-ESA): Use empathy not sympathy/pity. +2 for empathy, -2 for sympathy/pseudo-apology.
Willingness (SS-WTH): Offer + Demonstrate + Confirm. +3 Soft if all present.
Call Flow (SS-FLOW): Greeting→Discovery→Problem Solving→App Guidance→Referral→Wrap-up. +2 Process if correct.
Referral (SS-RTS): Pain Point Probe→Benefit Framing→CTA with Opt-out→Link Delivery. +2 Value Enablement.
${kbContext}

CRITICAL: In your category_scores output, each category MUST include an "evidence_points" array with 2-4 specific observations from the transcript that justify the score. These should be clear, concise bullet-point style strings.

Output comprehensive JSON with: summary, customer_tone_analysis, agent_tone_analysis, root_cause, customer_feedback_analysis, care_sequence_analysis, soft_skills_rules, common_concern_handling, sla_compliance, nlp_signals_detected, coaching_auto_flags, category_scores (with evidence_points per category), rule_evaluations, weighted_total_score, strengths, improvements, coaching_recommendations.`;
}

const COACHING_PROMPT = `Generate coaching points for a customer service agent. Focus on: behaviors not personality, specific examples, prioritize by impact, actionable recommendations.

Output JSON: { "coaching_points": [{ "title": "", "description": "", "priority": "high|medium|low", "category": "soft_skills|process_compliance|forms_audit|customer_engagement" }], "action_items": [{ "action": "", "due_in_days": 7, "measurable_outcome": "" }], "estimated_minutes": 15 }`;

const VOICE_BEHAVIOR_PROMPT = `Analyze this call transcript for customer voice behavior and satisfaction. Provide:

1. Customer tone trajectory: emotional state changes from start to end
2. Customer behavior type: cooperative/confrontational/passive/demanding
3. Agent attitude: warmth (0-100), patience (0-100), professionalism (0-100), proactiveness (0-100)
4. Service satisfaction score (0-100): satisfaction with agent's service delivery
5. Platform satisfaction score (0-100): satisfaction with 51Talk platform
6. Overall experience score (0-100)
7. Verbatim feedback: direct customer quotes categorized as positive/negative/neutral
8. Risk classification: churn risk (high/medium/low)
9. AI report summary and recommendations

Output JSON with all fields.`;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Auth check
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

    const { audioBase64: directBase64, storagePath, bucket, agentId, customerId, studentId, studentName, agentName } = await req.json();

    if (!agentId) {
      return new Response(JSON.stringify({ error: 'agentId is required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const adminClient = getAdminClient();

    // Resolve audio: prefer storage download over direct base64
    let audioBase64: string;
    if (storagePath && bucket) {
      console.log(`Downloading audio from storage: ${bucket}/${storagePath}`);
      const { data: fileData, error: dlError } = await adminClient.storage
        .from(bucket)
        .download(storagePath);
      if (dlError || !fileData) {
        throw new Error(`Failed to download audio: ${dlError?.message || 'No data'}`);
      }
      const arrayBuffer = await fileData.arrayBuffer();
      audioBase64 = base64Encode(arrayBuffer);
      console.log(`Downloaded audio, base64 length: ${audioBase64.length}`);
    } else if (directBase64) {
      audioBase64 = directBase64;
    } else {
      return new Response(JSON.stringify({ error: 'Provide { storagePath, bucket } or { audioBase64 }' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log(`Starting full audit pipeline for agent ${agentId} by auditor ${user.id}`);

    // Get agent profile for CRM name
    const { data: agentProfile } = await adminClient
      .from('profiles')
      .select('crm_name, name')
      .eq('user_id', agentId)
      .single();
    
    const agentCrmName = agentProfile?.crm_name || agentName || 'Unknown';
    const resolvedAgentName = agentProfile?.name || agentName || 'Unknown';

    // Fetch KB context for quality analysis
    let kbContext = '';
    try {
      kbContext = await fetchKBContext(adminClient);
      console.log(`KB context fetched: ${kbContext.length} chars`);
    } catch (e) {
      console.warn('Failed to fetch KB context, proceeding without:', e);
    }

    // ========== STEP 1: TRANSCRIBE ==========
    console.log("Step 1: Transcribing audio...");
    const transcribeData = await callAI([
      {
        role: "system",
        content: `You are an expert multilingual transcription assistant for Egyptian Arabic, Saudi Arabic, and English. Transcribe accurately, preserve Arabic in Arabic script, mark language transitions with [AR] or [EN] tags. Output ONLY transcription text.`
      },
      {
        role: "user",
        content: [
          { type: "text", text: "Transcribe this audio, detecting language:" },
          { type: "input_audio", input_audio: { data: audioBase64, format: "wav" } }
        ]
      }
    ], { temperature: 0.1 });

    const transcript = transcribeData.choices?.[0]?.message?.content || "";
    console.log(`Transcription complete: ${transcript.length} chars`);

    if (!transcript || transcript.length < 10) {
      return new Response(JSON.stringify({ 
        error: 'Transcription failed or audio too short',
        step: 'transcribe' 
      }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // ========== STEP 2: QUALITY ANALYSIS (KB-AWARE) ==========
    console.log("Step 2: Analyzing call quality with KB context...");
    const qualityPrompt = buildQualityPrompt(kbContext);
    const analysisData = await callAI([
      { role: "system", content: qualityPrompt },
      { role: "user", content: `Analyze this 51Talk Adult LOB call.\n\nAGENT: ${resolvedAgentName}\n\nTRANSCRIPT:\n${transcript}\n\nProvide comprehensive analysis in JSON format. IMPORTANT: Include evidence_points arrays in each category_scores entry.` }
    ], { response_format: { type: "json_object" } });

    let analysis;
    try {
      analysis = JSON.parse(analysisData.choices?.[0]?.message?.content || "{}");
    } catch {
      console.error("Failed to parse analysis response");
      analysis = { summary: "Analysis parsing failed", weighted_total_score: 0 };
    }

    const overallScore = analysis.weighted_total_score || analysis.overall_score || 0;
    console.log(`Quality analysis complete: score ${overallScore}`);

    // ========== STEP 3: AUTO-SCORE SCORECARD ==========
    console.log("Step 3: Auto-scoring scorecard...");
    const scorecardData: Record<string, { passed: boolean | null; notes: string }> = {};
    
    if (analysis.category_scores) {
      const categories = ['soft_skills', 'process_compliance', 'forms_audit', 'customer_engagement'];
      for (const cat of categories) {
        const catData = analysis.category_scores[cat];
        if (catData?.items) {
          for (const [itemKey, itemValue] of Object.entries(catData.items)) {
            const item = itemValue as any;
            scorecardData[`${cat}.${itemKey}`] = {
              passed: item.passed ?? null,
              notes: item.evidence || ''
            };
          }
        }
      }
    }

    // ========== STEP 4: GENERATE COACHING ==========
    console.log("Step 4: Generating coaching points...");
    const coachingData = await callAI([
      { role: "system", content: COACHING_PROMPT },
      { role: "user", content: `Generate coaching for agent ${resolvedAgentName}:\n\n${JSON.stringify(analysis, null, 2)}` }
    ], { response_format: { type: "json_object" } });

    let coaching;
    try {
      coaching = JSON.parse(coachingData.choices?.[0]?.message?.content || "{}");
    } catch {
      coaching = { coaching_points: [], action_items: [], estimated_minutes: 15 };
    }

    // ========== STEP 5: SAVE CALL AUDIT ==========
    console.log("Step 5: Saving call audit record...");
    const { data: auditRecord, error: auditError } = await adminClient
      .from('call_audits')
      .insert({
        agent_id: agentId,
        auditor_id: user.id,
        customer_id: customerId || null,
        transcript: transcript,
        ai_analysis: analysis,
        overall_score: Math.round(overallScore),
        scorecard_data: scorecardData,
        coaching_data: coaching,
        pipeline_status: 'completed',
        student_id: studentId || null,
        status: 'draft'
      })
      .select('id')
      .single();

    if (auditError) {
      console.error("Failed to save audit:", auditError);
      throw new Error(`Failed to save audit: ${auditError.message}`);
    }

    console.log(`Audit record saved: ${auditRecord.id}`);

    // ========== STEP 6: VOICE BEHAVIOR ANALYSIS ==========
    console.log("Step 6: Running voice behavior analysis...");
    const voiceData = await callAI([
      { role: "system", content: VOICE_BEHAVIOR_PROMPT },
      { role: "user", content: `Analyze this call transcript for customer satisfaction and voice behavior:\n\nAGENT: ${resolvedAgentName} (${agentCrmName})\nCUSTOMER: ${studentName || 'Unknown'}\n\nTRANSCRIPT:\n${transcript}` }
    ], { response_format: { type: "json_object" } });

    let voiceBehavior;
    try {
      voiceBehavior = JSON.parse(voiceData.choices?.[0]?.message?.content || "{}");
    } catch {
      voiceBehavior = {};
    }

    const { data: vbaRecord } = await adminClient
      .from('voice_behavior_analysis')
      .insert({
        call_audit_id: auditRecord.id,
        agent_id: agentId,
        customer_id: customerId || null,
        customer_name: studentName || null,
        student_id: studentId || null,
        agent_crm_name: agentCrmName,
        call_type: 'customer_service',
        customer_tone_trajectory: voiceBehavior.customer_tone_trajectory || [],
        customer_behavior_type: voiceBehavior.customer_behavior_type || 'unknown',
        customer_emotion_summary: voiceBehavior.customer_emotion_summary || '',
        agent_warmth_score: voiceBehavior.agent_warmth_score || 0,
        agent_patience_score: voiceBehavior.agent_patience_score || 0,
        agent_professionalism_score: voiceBehavior.agent_professionalism_score || 0,
        agent_proactiveness_score: voiceBehavior.agent_proactiveness_score || 0,
        agent_attitude_summary: voiceBehavior.agent_attitude_summary || '',
        service_satisfaction_score: voiceBehavior.service_satisfaction_score || 0,
        platform_satisfaction_score: voiceBehavior.platform_satisfaction_score || 0,
        overall_experience_score: voiceBehavior.overall_experience_score || 0,
        verbatim_feedback: voiceBehavior.verbatim_feedback || [],
        risk_classification: voiceBehavior.risk_classification || 'low',
        churn_risk: voiceBehavior.churn_risk || 'low',
        ai_report_summary: voiceBehavior.ai_report_summary || '',
        ai_recommendations: voiceBehavior.ai_recommendations || [],
        analyzed_by: user.id
      })
      .select('id')
      .single();

    // Create notification for auditor
    await adminClient.from('notifications').insert({
      user_id: user.id,
      title: 'Full Audit Complete',
      message: `AI audit for ${resolvedAgentName} completed. Score: ${Math.round(overallScore)}%`,
      type: 'system',
      source_type: 'call_audits',
      source_id: auditRecord.id
    });

    console.log("Full audit pipeline completed successfully");

    return new Response(JSON.stringify({
      success: true,
      auditId: auditRecord.id,
      transcript,
      analysis,
      overallScore: Math.round(overallScore),
      scorecardData,
      coaching,
      voiceBehavior,
      voiceBehaviorId: vbaRecord?.id
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error) {
    console.error("full-call-audit error:", error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    const statusCode = message.includes('rate limit') || message.includes('429') ? 429
      : message.includes('402') || message.includes('payment') ? 402
      : 500;
    return new Response(JSON.stringify({ 
      error: message,
      errorType: statusCode === 429 ? 'rate_limited' : statusCode === 402 ? 'payment_required' : 'server_error'
    }), {
      status: statusCode, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
