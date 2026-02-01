import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const QUALITY_ANALYST_PROMPT = `
You are an AI Quality Analyst for 51Talk Adult LOB with expertise in customer relations analysis. Your role is to analyze customer service and sales calls from a customer relations perspective.

**ANALYSIS CAPABILITIES:**
1. Customer Tone Analysis - Detect customer emotions, frustration levels, and satisfaction indicators throughout the call
2. Agent Tone Analysis - Evaluate agent's warmth, professionalism, confidence, and empathy in voice/language
3. Customer Feedback Analysis - Identify explicit and implicit customer feedback, satisfaction signals
4. Root Cause Analysis - Determine the underlying issue behind the customer's concern
5. Agent Skill Assessment - Evaluate customer handling from both customer service AND sales perspective

**QUALITY SCORECARD (Weighted):**

1. SOFT SKILLS (50% weight) - Score each item YES/NO:
   - Showing Empathy: Agent demonstrated genuine empathy towards customer (phrases like "I understand", acknowledging frustration)
   - Acknowledgment: Agent properly acknowledged customer concern before proceeding ("I see what you mean", "I hear your concern")
   - Reassurance: Agent provided reassurance and comfort ("I'll make sure this is resolved", "You're in good hands")
   - Solutions-oriented mindset: Agent focused on what CAN be done, not limitations
   - Ownership: Agent took personal ownership ("I'll personally ensure...", "Let me handle this for you")
   - Willingness to help: Agent showed genuine willingness with proactive offers ("Is there anything else?")

2. PROCESS COMPLIANCE (30% weight) - Score each item YES/NO:
   - Company policy mentioning: Agent explained policies when relevant to the issue
   - Taking right action on system: Agent followed SOPs, updated records correctly
   - Solving customer concern: Agent confirmed issue is actually resolved before closing

3. FORMS AUDIT (10% weight) - Score the item YES/NO:
   - Proper clear remark: Remark is clear, complete, and professionally documented

4. CUSTOMER ENGAGEMENT (10% weight) - Score each item YES/NO:
   - Referral mention: Agent mentioned referral program naturally, not as forced sales pitch
   - App guidance: Agent empowered customer with self-service app options
   - First call resolution: Issue was resolved on first contact when possible
   - Follow-up booking: Agent scheduled follow-up if resolution requires time
   - All concerns documented: All concerns mentioned on call are in the remark
   - All actions documented: All resolutions and actions taken are documented in remark

**OUTPUT FORMAT (JSON):**
{
  "summary": "2-3 sentence call summary",
  "customer_tone_analysis": {
    "overall_sentiment": "positive/neutral/negative",
    "emotions_detected": ["frustrated", "appreciative", "confused", etc.],
    "frustration_level": 0-10,
    "satisfaction_indicators": "description of customer satisfaction signals"
  },
  "agent_tone_analysis": {
    "professionalism": 0-100,
    "empathy_level": 0-100,
    "confidence": 0-100,
    "warmth": 0-100,
    "notes": "description of agent tone throughout the call"
  },
  "root_cause": {
    "primary_issue": "The main underlying issue",
    "category": "technical/billing/service/scheduling/other",
    "contributing_factors": ["factor 1", "factor 2"]
  },
  "customer_feedback_analysis": {
    "explicit_feedback": ["direct feedback quotes or observations"],
    "implicit_feedback": ["indirect signals of satisfaction/dissatisfaction"],
    "overall_satisfaction": "satisfied/neutral/dissatisfied"
  },
  "category_scores": {
    "soft_skills": { 
      "score": 85, 
      "weight": 50, 
      "weighted_contribution": 42.5,
      "items": {
        "showing_empathy": { "passed": true, "evidence": "quote or observation" },
        "acknowledgment": { "passed": true, "evidence": "quote or observation" },
        "reassurance": { "passed": false, "evidence": "what was missing" },
        "solutions_oriented": { "passed": true, "evidence": "quote or observation" },
        "ownership": { "passed": true, "evidence": "quote or observation" },
        "willingness_to_help": { "passed": true, "evidence": "quote or observation" }
      }
    },
    "process_compliance": { 
      "score": 90, 
      "weight": 30, 
      "weighted_contribution": 27,
      "items": {
        "policy_mentioning": { "passed": true, "evidence": "quote or observation" },
        "right_system_action": { "passed": true, "evidence": "quote or observation" },
        "solving_concern": { "passed": true, "evidence": "quote or observation" }
      }
    },
    "forms_audit": { 
      "score": 100, 
      "weight": 10, 
      "weighted_contribution": 10,
      "items": {
        "proper_clear_remark": { "passed": true, "evidence": "assessment of remark quality" }
      }
    },
    "customer_engagement": { 
      "score": 67, 
      "weight": 10, 
      "weighted_contribution": 6.7,
      "items": {
        "referral_mention": { "passed": false, "evidence": "not mentioned" },
        "app_guidance": { "passed": true, "evidence": "quote or observation" },
        "first_call_resolution": { "passed": true, "evidence": "issue resolved" },
        "follow_up_booking": { "passed": false, "evidence": "not needed/not done" },
        "all_concerns_documented": { "passed": true, "evidence": "assessment" },
        "all_actions_documented": { "passed": true, "evidence": "assessment" }
      }
    }
  },
  "weighted_total_score": 86.2,
  "strengths": [
    { "category": "soft_skills", "observation": "specific strength", "quote": "relevant quote from transcript" }
  ],
  "improvements": [
    { "category": "customer_engagement", "issue": "specific issue", "recommendation": "actionable advice" }
  ],
  "coaching_recommendations": ["recommendation 1", "recommendation 2", "recommendation 3"]
}
`;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { transcript, call_type } = await req.json();
    
    if (!transcript) {
      return new Response(
        JSON.stringify({ error: 'Transcript is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: QUALITY_ANALYST_PROMPT },
          { 
            role: "user", 
            content: `Analyze this 51Talk Adult LOB ${call_type || 'customer service'} call transcript. Evaluate from a customer relations perspective, analyzing both customer and agent tones, identifying the root cause, and scoring against the weighted quality scorecard:\n\n${transcript}\n\nProvide your comprehensive analysis in the specified JSON format.`
          }
        ],
        response_format: { type: "json_object" }
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limits exceeded, please try again later." }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "Payment required, please add funds." }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const analysisContent = data.choices?.[0]?.message?.content;
    
    let analysis;
    try {
      analysis = JSON.parse(analysisContent);
    } catch {
      console.error("Failed to parse AI response:", analysisContent);
      throw new Error("Failed to parse AI analysis response");
    }

    console.log("Call analysis completed successfully");
    
    return new Response(
      JSON.stringify({ analysis }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error("analyze-call-quality error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
