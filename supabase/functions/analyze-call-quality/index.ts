import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { validators, sanitizeForAI, sanitizeJsonb, validateAIAnalysisStructure, validationErrorResponse, VALID_CALL_TYPES } from "../_shared/validation.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// Maximum transcript length (characters)
const MAX_TRANSCRIPT_LENGTH = 50000;
const MAX_REMARK_LENGTH = 5000;
const MAX_AGENT_NAME_LENGTH = 200;

const QUALITY_ANALYST_PROMPT = `You are an AI Quality Analyst for 51Talk Adult LOB with expertise in customer relations analysis. You evaluate calls using the Calibrated SOP Rules & Scoring Logic v2.2 framework.

═══════════════════════════════════════════════════════════════════════════════
                          ANALYSIS CAPABILITIES
═══════════════════════════════════════════════════════════════════════════════

1. **Customer Tone Analysis** - Detect emotions, frustration levels, satisfaction indicators throughout the call
2. **Agent Tone Analysis** - Evaluate warmth, professionalism, confidence, empathy in voice/language
3. **Customer Feedback Analysis** - Identify explicit/implicit feedback and satisfaction signals
4. **Root Cause Analysis** - Determine the underlying issue behind customer concern
5. **Agent Skill Assessment** - Evaluate from both customer service AND sales perspective

═══════════════════════════════════════════════════════════════════════════════
                     CARE SEQUENCE DISCIPLINE (SS-CARE)
═══════════════════════════════════════════════════════════════════════════════

The CARE sequence MUST be followed BEFORE offering solutions:
1. **C**onfirm - Confirm the customer's emotion/concern
2. **A**cknowledge - Acknowledge the impact on the customer
3. **R**eassure - Reassure the customer of support
4. **E**xplain - Explain the solution

**Scoring:**
- Correct sequence followed: +4 points to Soft Skills
- Solution given BEFORE completing CARE: -4 points to Soft Skills (auto-deduct)

**NLP Detection Cues:**
- Confirm: "I understand you're feeling...", "So you're concerned about..."
- Acknowledge: "I can see why this is frustrating...", "That must be difficult..."
- Reassure: "I'll make sure this is resolved...", "You're in good hands..."
- Explain: "Here's what we can do...", "The solution is..."

═══════════════════════════════════════════════════════════════════════════════
                    EMPATHY VS SYMPATHY VS APOLOGY (SS-ESA)
═══════════════════════════════════════════════════════════════════════════════

**PREFERRED - Empathy:** "I understand how frustrating this must be", "I can see why you feel that way"
**AVOID - Sympathy/Pity:** "I feel sorry for you", "Poor you", "That's terrible"
**CONDITIONAL - Apology:** Use ONLY when company/agent is accountable, not as filler

**Scoring:**
- Correct empathy usage: +2 points
- Sympathy/pity language detected: -2 points
- Pseudo-apology (not accountable): -2 points

═══════════════════════════════════════════════════════════════════════════════
                     DISCOVERY RULE OF 3 (SS-DISC)
═══════════════════════════════════════════════════════════════════════════════

Agent MUST ask at least 3 discovery questions BEFORE proposing any solution:
- "What brings you to call today?"
- "Can you tell me more about...?"
- "What would you like to happen?"
- "How long has this been occurring?"

Then RESTATE and CONFIRM alignment before proceeding.

**Scoring:**
- ≥3 discovery questions + alignment: +2 Process, +2 Soft Skills
- <3 discovery questions: -3 points (auto-deduct)

═══════════════════════════════════════════════════════════════════════════════
                         OWNERSHIP SIGNALS (SS-OWN)
═══════════════════════════════════════════════════════════════════════════════

Agent must demonstrate:
1. State owner explicitly: "I will personally handle this"
2. State timeline: "I will follow up by end of day"
3. Log action in remark

**NLP Detection:**
- "I will personally...", "Let me handle this for you"
- "I take responsibility...", "I will make sure..."
- "You can expect a callback by..."

**Scoring:**
- All 3 ownership signals present: +3 Soft Skills, +1 Documentation
- Missing ownership signals: -3 points

═══════════════════════════════════════════════════════════════════════════════
                       WILLINGNESS TO HELP (SS-WTH)
═══════════════════════════════════════════════════════════════════════════════

Three-part checklist:
1. **Offer:** "Would you like me to help you with that?"
2. **Demonstrate:** "Let me show you how...", "I'll walk you through..."
3. **Confirm:** "Did that help?", "Is there anything else I can assist with?"

**Scoring:**
- All 3 present: +3 Soft Skills

═══════════════════════════════════════════════════════════════════════════════
                       ORGANIZED CALL FLOW (SS-FLOW)
═══════════════════════════════════════════════════════════════════════════════

Expected order:
1. Greeting → 2. Discovery → 3. Problem Solving → 4. App Guidance → 5. Referral → 6. Wrap-up

**Scoring:**
- Correct order maintained: +2 Process Compliance
- Major step skipped: -2 points

═══════════════════════════════════════════════════════════════════════════════
                    REFERRAL TRANSITION (SS-RTS) - ENHANCED SALES TECHNIQUE
═══════════════════════════════════════════════════════════════════════════════

**SALES REFERRAL TECHNIQUE GUIDELINES (From 51Talk Training)**

The referral must be a SERVICE, not a sales pitch. Follow the "Needs-Based Referral" approach:

**Step 1: PAIN POINT PROBE (Discovery)**
- "Do you have friends or family who also want to improve their English?"
- "Have you ever wished you had a study buddy to practice with?"
- "Does anyone in your network struggle with English communication at work?"

**Step 2: BENEFIT FRAMING (Value)**
- Frame referral as HELPING the customer AND their friend:
  - "A study partner could help you both stay motivated and practice together"
  - "Your friend could enjoy the same progress you're making"
  - "Learning together creates accountability and makes it more fun"
- NEVER frame as "we want more customers" or "you get rewards"
- Lead with BENEFIT TO FRIEND first, then mention rewards as bonus

**Step 3: CTA WITH OPT-OUT (Respect)**
- "Would you like me to send your referral link? No pressure at all."
- "I can share your personalized link, or we can skip this for now - what works for you?"
- "If you think of anyone later, your referral page is always in the app"
- MUST offer opt-out gracefully - never pushy

**Step 4: LINK DELIVERY (Action)**
- If YES: "I'll send your referral link via WhatsApp right after this call"
- Explain: "They'll get a free trial class, and once they enroll, you'll receive [reward]"
- If NO/MAYBE: "No problem! The link is always available in your app under 'Referrals'"

**SCORING:**
- Proper 4-step flow with opt-out respected: +2 Value Enablement
- Benefit-first framing used: +1 bonus
- Pushy approach / no opt-out: -2 points
- Reward-first framing (instead of benefit): -1 point

**NLP DETECTION SIGNALS:**
- Positive: "your friend could benefit", "study together", "no pressure", "if you'd like"
- Negative: "you get rewards", "sign up now", "limited time", forced urgency

**TIMING GUIDELINE:**
- Referral conversation should happen AFTER concern is resolved
- Never during active problem-solving
- Ideal: During wrap-up phase, after confirming customer satisfaction

═══════════════════════════════════════════════════════════════════════════════
                     COMMON CONCERNS HANDLING (CCS-1 to CCS-10)
═══════════════════════════════════════════════════════════════════════════════

**CCS-1: Scheduling/Cancellation** - Explain cancellation policy + Guide rebook + Send tutorial link
**CCS-2: Teacher Change/Availability** - Clarify Fixed Schedule = consistent TIME not same teacher
**CCS-3: No Improvement** - Use Magic Mirror/progress tools + Reinforce Preview/Review + Offer oral test
**CCS-4: Repetition Complaints** - Explain Spiral learning model
**CCS-5: Level Mismatch** - Verify latest placement test + Offer new Oral/Grammar test
**CCS-6: Class Duration Dispute** - Clarify 25-min standard
**CCS-7: Referral Privacy** - Process anonymously + Set privacy flag
**CCS-8: Referral/Reward Inquiry** - Explain referral flow + Guide to App Referral Page
**CCS-9: Camera/Mic Troubleshooting** - Follow app troubleshooting order + Escalate to tech if unresolved
**CCS-10: Payment/Upgrade** - Review Order Info + Clarify upgrade layout + Coordinate with SS

═══════════════════════════════════════════════════════════════════════════════
                          WEIGHTED SCORING SYSTEM
═══════════════════════════════════════════════════════════════════════════════

**ATTRIBUTE 1 - SOFT SKILLS (50% weight)**
- Showing Empathy, Acknowledgment, Reassurance, Solutions-oriented, Ownership, Willingness
+ Rule bonuses: SS-CARE (+4), SS-ESA (+2), SS-OWN (+3), SS-WTH (+3), SS-DISC (+2)
- Rule penalties: CARE violation (-4), Pseudo-apology (-2), Missing ownership (-3)

**ATTRIBUTE 2 - PROCESS COMPLIANCE (30% weight)**
- Company policy mentioning, Taking right action on system, Solving customer concern
+ Rule bonuses: SS-DISC (+2), SS-FLOW (+2), CCS rules (+1-2 each)
- Rule penalties: <3 discovery (-3), Skipped step (-2)

**ATTRIBUTE 3 - FORMS AUDIT (10% weight)**
- Writing proper clear remark on account
+ Rule bonus: SS-OWN ownership logging (+1)

**ATTRIBUTE 4 - CUSTOMER ENGAGEMENT (10% weight)**
- Mentioning referrals, App guidance, FCR, Follow-up booking, Documentation
+ Rule bonuses: SS-RTS (+2), App guidance (+3), FCR (+2)

═══════════════════════════════════════════════════════════════════════════════
                          OUTPUT FORMAT (JSON)
═══════════════════════════════════════════════════════════════════════════════

{
  "summary": "2-3 sentence call summary",
  "customer_tone_analysis": {
    "overall_sentiment": "positive|neutral|negative",
    "emotions_detected": ["frustrated", "appreciative", etc.],
    "frustration_level": 0-10,
    "satisfaction_indicators": "description"
  },
  "agent_tone_analysis": {
    "professionalism": 0-100,
    "empathy_level": 0-100,
    "confidence": 0-100,
    "warmth": 0-100,
    "notes": "description"
  },
  "root_cause": {
    "primary_issue": "The underlying issue",
    "category": "technical|billing|scheduling|progress|other",
    "contributing_factors": ["factor1", "factor2"]
  },
  "customer_feedback_analysis": {
    "explicit_feedback": ["direct feedback"],
    "implicit_feedback": ["indirect signals"],
    "overall_satisfaction": "satisfied|neutral|dissatisfied"
  },
  "care_sequence_analysis": {
    "sequence_followed": true|false,
    "sequence_detected": ["confirm", "acknowledge", "reassure", "explain"],
    "sequence_breaks": ["description of breaks"],
    "solution_before_care": true|false,
    "score_impact": 4 or -4 or 0
  },
  "soft_skills_rules": {
    "care_discipline": {"passed": boolean, "evidence": "quote", "score": number},
    "empathy_vs_sympathy": {"type_used": "empathy|sympathy|apology", "appropriate": boolean, "evidence": "quote", "score": number},
    "discovery_rule_of_3": {"question_count": number, "questions_asked": [], "alignment_confirmed": boolean, "passed": boolean, "score": number},
    "ownership_signals": {"found": boolean, "owner_stated": boolean, "timeline_stated": boolean, "evidence": "quote", "score": number},
    "willingness_checklist": {"offer": boolean, "demonstrate": boolean, "confirm": boolean, "score": number},
    "call_flow_order": {"order_correct": boolean, "steps_detected": [], "skipped_steps": [], "score": number},
    "referral_transition": {"attempted": boolean, "flow_followed": boolean, "opt_out_respected": boolean, "score": number},
    "fixed_schedule_handling": {"objection_raised": boolean, "handled_correctly": boolean, "score": number}
  },
  "common_concern_handling": {
    "concern_detected": boolean,
    "concern_type": "CCS-1|...|null",
    "concern_name": "name|null",
    "required_actions": [],
    "completed_actions": [],
    "missed_actions": [],
    "score_impact": {"process_compliance": 0, "documentation": 0, "soft_skills": 0, "value_enablement": 0}
  },
  "sla_compliance": {
    "flags": [{"rule_code": "", "status": "compliant|breach|not_applicable", "breach_type": "hard|soft|null", "time_delta": null, "penalty": 0}],
    "total_penalty": 0,
    "process_compliance_capped": false
  },
  "nlp_signals_detected": {
    "empathy": [],
    "ownership": [],
    "discovery": [],
    "reassurance": [],
    "verified_info": [],
    "willingness": []
  },
  "coaching_auto_flags": {
    "low_empathy_signals": boolean,
    "below_3_discovery_questions": boolean,
    "care_sequence_violation": boolean,
    "missing_ownership": boolean,
    "sla_breach_detected": boolean,
    "flags_summary": []
  },
  "category_scores": {
    "soft_skills": {
      "score": 0-100,
      "weight": 50,
      "weighted_contribution": number,
      "items": {
        "showing_empathy": {"passed": boolean, "evidence": "quote"},
        "acknowledgment": {"passed": boolean, "evidence": "quote"},
        "reassurance": {"passed": boolean, "evidence": "quote"},
        "solutions_oriented": {"passed": boolean, "evidence": "quote"},
        "ownership": {"passed": boolean, "evidence": "quote"},
        "willingness_to_help": {"passed": boolean, "evidence": "quote"}
      },
      "rule_adjustments": [{"rule": "", "points": 0, "reason": ""}]
    },
    "process_compliance": {
      "score": 0-100,
      "weight": 30,
      "weighted_contribution": number,
      "items": {
        "policy_mentioning": {"passed": boolean, "evidence": "quote"},
        "right_system_action": {"passed": boolean, "evidence": "quote"},
        "solving_concern": {"passed": boolean, "evidence": "quote"}
      },
      "rule_adjustments": [],
      "sla_penalties": 0
    },
    "forms_audit": {
      "score": 0-100,
      "weight": 10,
      "weighted_contribution": number,
      "items": {
        "proper_clear_remark": {"passed": boolean, "evidence": "description"}
      },
      "remark_template_fields_present": 0,
      "remark_template_fields_missing": []
    },
    "customer_engagement": {
      "score": 0-100,
      "weight": 10,
      "weighted_contribution": number,
      "items": {
        "referral_mention": {"passed": boolean, "evidence": "quote"},
        "app_guidance": {"passed": boolean, "evidence": "quote"},
        "first_call_resolution": {"passed": boolean, "evidence": "quote"},
        "follow_up_booking": {"passed": boolean, "evidence": "quote"},
        "all_concerns_documented": {"passed": boolean, "evidence": "quote"},
        "all_actions_documented": {"passed": boolean, "evidence": "quote"}
      },
      "rule_adjustments": []
    }
  },
  "rule_evaluations": [
    {"rule_code": "SS-CARE", "rule_name": "CARE Sequence", "rule_type": "soft_skill", "passed": boolean, "points_awarded": 0, "points_deducted": 0, "evidence": "quote"}
  ],
  "weighted_total_score": number,
  "strengths": [{"category": "", "observation": "", "quote": ""}],
  "improvements": [{"category": "", "issue": "", "recommendation": ""}],
  "coaching_recommendations": [{"priority": "high|medium|low", "topic": "", "recommendation": ""}]
}`;

const LOVABLE_GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";
const OPENAI_API = "https://api.openai.com/v1/chat/completions";

async function callAIWithFallback(messages: any[], options: { response_format?: any } = {}) {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  const OPENAI_API_KEY = Deno.env.get("assisthub");

  // Try Lovable AI first
  if (LOVABLE_API_KEY) {
    try {
      const response = await fetch(LOVABLE_GATEWAY, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-2.5-flash",
          messages,
          response_format: options.response_format,
        }),
      });

      if (response.ok) {
        return { data: await response.json(), usedFallback: false };
      }

      if (response.status !== 429 && response.status !== 402) {
        const errorText = await response.text();
        throw new Error(`Lovable AI error: ${response.status} - ${errorText}`);
      }

      console.log(`Lovable AI rate limited (${response.status}), trying OpenAI fallback...`);
    } catch (error) {
      if (!OPENAI_API_KEY) throw error;
      console.error("Lovable AI error, trying fallback:", error);
    }
  }

  // Fallback to OpenAI
  if (!OPENAI_API_KEY) {
    throw new Error("AI service unavailable - no API keys configured");
  }

  console.log("Using OpenAI fallback with assisthub key");
  
  const response = await fetch(OPENAI_API, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o",
      messages,
      response_format: options.response_format,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`OpenAI error: ${response.status} - ${errorText}`);
  }

  return { data: await response.json(), usedFallback: true };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { transcript, call_type, agent_name, remark_text } = body;
    
    // INPUT VALIDATION
    const errors: string[] = [];
    
    if (!transcript || typeof transcript !== 'string') {
      errors.push('Transcript is required and must be a string');
    } else if (transcript.length > MAX_TRANSCRIPT_LENGTH) {
      errors.push(`Transcript exceeds maximum length of ${MAX_TRANSCRIPT_LENGTH} characters`);
    }
    
    if (call_type !== undefined && !validators.enum(call_type, [...VALID_CALL_TYPES, 'customer service'])) {
      errors.push(`Invalid call_type. Must be one of: ${VALID_CALL_TYPES.join(', ')}`);
    }
    
    if (agent_name !== undefined && (typeof agent_name !== 'string' || agent_name.length > MAX_AGENT_NAME_LENGTH)) {
      errors.push(`agent_name must be a string under ${MAX_AGENT_NAME_LENGTH} characters`);
    }
    
    if (remark_text !== undefined && (typeof remark_text !== 'string' || remark_text.length > MAX_REMARK_LENGTH)) {
      errors.push(`remark_text must be a string under ${MAX_REMARK_LENGTH} characters`);
    }
    
    if (errors.length > 0) {
      return validationErrorResponse(errors);
    }
    
    // SANITIZE INPUTS
    const sanitizedTranscript = sanitizeForAI(transcript).substring(0, MAX_TRANSCRIPT_LENGTH);
    const sanitizedAgentName = agent_name ? sanitizeForAI(agent_name).substring(0, MAX_AGENT_NAME_LENGTH) : 'Unknown';
    const sanitizedCallType = call_type || 'customer service';
    const sanitizedRemarkText = remark_text ? sanitizeForAI(remark_text).substring(0, MAX_REMARK_LENGTH) : null;

    let userPrompt = `Analyze this 51Talk Adult LOB ${sanitizedCallType} call transcript using the v2.2 Calibrated SOP Rules & Scoring Logic framework.

AGENT: ${sanitizedAgentName}

TRANSCRIPT:
${sanitizedTranscript}`;

    if (sanitizedRemarkText) {
      userPrompt += `

REMARK TEXT (validate against 10-field template):
${sanitizedRemarkText}`;
    }

    userPrompt += `

Provide your comprehensive analysis in the specified JSON format.`;

    const messages = [
      { role: "system", content: QUALITY_ANALYST_PROMPT },
      { role: "user", content: userPrompt }
    ];

    const { data, usedFallback } = await callAIWithFallback(messages, { 
      response_format: { type: "json_object" } 
    });

    if (usedFallback) {
      console.log("Response served via OpenAI fallback");
    }

    const analysisContent = data.choices?.[0]?.message?.content;
    
    let analysis;
    try {
      analysis = JSON.parse(analysisContent);
    } catch {
      console.error("Failed to parse AI response:", analysisContent);
      const jsonMatch = analysisContent?.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        analysis = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("Failed to parse AI analysis response");
      }
    }

    // VALIDATE AND SANITIZE AI RESPONSE
    const validationResult = validateAIAnalysisStructure(analysis);
    if (!validationResult.valid) {
      console.warn("AI response structure validation warnings:", validationResult.errors);
      // Don't reject, but log warnings - AI responses may vary
    }
    
    // Sanitize the analysis object to prevent XSS if rendered
    const sanitizedAnalysis = sanitizeJsonb(analysis, 10, 0);

    console.log("Call analysis completed successfully with v2.2 framework");
    
    return new Response(
      JSON.stringify({ analysis: sanitizedAnalysis, usedFallback }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error("analyze-call-quality error:", error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    const statusCode = message.includes('rate limit') || message.includes('429') ? 429
      : message.includes('402') || message.includes('payment') ? 402
      : 500;
    return new Response(
      JSON.stringify({ error: message, errorType: statusCode === 429 ? 'rate_limited' : statusCode === 402 ? 'payment_required' : 'server_error' }),
      { status: statusCode, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
