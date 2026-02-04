import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";
import { callAIWithFallback, parseAIResponse } from "../_shared/ai-fallback.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { analysisType, period, teamId } = await req.json();

    // Validate analysis type
    const validAnalysisTypes = ['swot', 'tows', 'pdca', 'dmaic', 'root_cause'];
    if (!validAnalysisTypes.includes(analysisType)) {
      return new Response(JSON.stringify({ error: "Invalid analysis type" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch historical metrics for trend analysis
    const { data: accessibleIds } = await supabaseClient.rpc('get_hierarchy_members', { _user_id: user.id });

    // Get agent metrics
    const { data: metricsData } = await supabaseClient
      .from('agent_metrics')
      .select('*, profiles:user_id(name, crm_name, teams:team_id(name))')
      .in('user_id', accessibleIds || []);

    // Get DPR reports for trends
    const { data: dprData } = await supabaseClient
      .from('dpr_reports')
      .select('*')
      .in('agent_id', accessibleIds || [])
      .order('report_date', { ascending: false })
      .limit(500);

    // Get quality audits for trends
    const { data: auditData } = await supabaseClient
      .from('call_audits')
      .select('agent_id, overall_score, created_at')
      .in('agent_id', accessibleIds || [])
      .order('created_at', { ascending: false })
      .limit(200);

    // Calculate aggregate metrics
    const aggregateMetrics = calculateAggregates(metricsData || [], dprData || [], auditData || []);

    // Generate Lean Six Sigma analysis using AI
    const analysisPrompt = buildAnalysisPrompt(analysisType, period, aggregateMetrics);
    
    const { response, usedFallback } = await callAIWithFallback({
      model: "google/gemini-3-pro-preview",
      messages: [
        { role: "system", content: LEAN_SIX_SIGMA_SYSTEM_PROMPT },
        { role: "user", content: analysisPrompt },
      ],
      temperature: 0.7,
      max_tokens: 4000,
    });

    const result = await parseAIResponse(response);
    const analysisContent = result.choices?.[0]?.message?.content || "";

    // Parse the AI response into structured slides
    const slides = parseAnalysisToSlides(analysisContent, analysisType);

    // Store the generated report
    const { data: reportRecord, error: insertError } = await supabaseClient
      .from('ai_generated_reports')
      .insert({
        report_title: `${analysisType.toUpperCase()} Analysis - ${period || 'Monthly'} Review`,
        report_type: 'powerpoint',
        generated_by: user.id,
        content_json: { slides, rawAnalysis: analysisContent, aggregateMetrics },
        analysis_type: analysisType,
        report_period_start: period?.start || null,
        report_period_end: period?.end || null,
        status: 'completed',
      })
      .select()
      .single();

    if (insertError) {
      console.error("Error storing report:", insertError);
    }

    return new Response(JSON.stringify({
      success: true,
      reportId: reportRecord?.id,
      analysisType,
      slides,
      aggregateMetrics,
      usedFallback,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: unknown) {
    console.error("Generate PowerPoint Review Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

const LEAN_SIX_SIGMA_SYSTEM_PROMPT = `You are a Lean Six Sigma Black Belt analyst specializing in contact center performance optimization. Your role is to create comprehensive performance review presentations using established methodologies.

Key Frameworks to Apply:
- SWOT: Strengths, Weaknesses, Opportunities, Threats
- TOWS: Threats-Opportunities-Weaknesses-Strengths strategic matrix
- PDCA: Plan-Do-Check-Act continuous improvement cycle
- DMAIC: Define-Measure-Analyze-Improve-Control methodology
- Root Cause: 5 Whys, Fishbone diagrams, Pareto analysis

For each analysis, provide:
1. Executive Summary (2-3 sentences)
2. Key Metrics Overview with trend indicators
3. Detailed Analysis using the selected methodology
4. Data-Driven Insights with specific numbers
5. Action Plan with owners and timelines
6. Next Period Targets and KPIs

Format your response as structured slides with clear headings and bullet points.
Use specific metrics and percentages from the data provided.
Be actionable and constructive in recommendations.`;

function buildAnalysisPrompt(analysisType: string, period: any, metrics: any): string {
  const methodologyGuides: Record<string, string> = {
    swot: `Perform a SWOT Analysis:
- Strengths: What are we doing well? Top performers?
- Weaknesses: Where are we struggling? Bottom performers?
- Opportunities: What can we improve? Market trends?
- Threats: What risks do we face? Competitive pressures?`,
    
    tows: `Create a TOWS Strategic Matrix:
- SO Strategies: Use Strengths to exploit Opportunities
- ST Strategies: Use Strengths to avoid Threats
- WO Strategies: Overcome Weaknesses by exploiting Opportunities
- WT Strategies: Minimize Weaknesses and avoid Threats`,
    
    pdca: `Apply PDCA Cycle:
- PLAN: What improvements should we target? Specific goals?
- DO: What actions will we implement? Timeline?
- CHECK: How will we measure success? KPIs?
- ACT: How will we standardize improvements?`,
    
    dmaic: `Follow DMAIC Methodology:
- DEFINE: What is the problem? Scope and goals?
- MEASURE: What are current performance levels?
- ANALYZE: What are the root causes of gaps?
- IMPROVE: What solutions will address root causes?
- CONTROL: How will we sustain improvements?`,
    
    root_cause: `Conduct Root Cause Analysis:
- Identify top 3 performance gaps
- Apply 5 Whys technique for each gap
- Create fishbone diagram categories (People, Process, Technology, Environment)
- Pareto analysis: Which 20% of causes drive 80% of issues?
- Recommended corrective actions`,
  };

  return `Analysis Type: ${analysisType.toUpperCase()}
Period: ${period?.label || 'Current Month'}

Team Performance Data:
${JSON.stringify(metrics, null, 2)}

${methodologyGuides[analysisType]}

Create a comprehensive presentation with 6-8 slides covering the analysis framework above.
Include specific numbers and percentages from the provided data.
Provide actionable recommendations with timelines.`;
}

function calculateAggregates(metrics: any[], dprData: any[], auditData: any[]): any {
  const totalAgents = metrics.length;
  
  // Class consumption averages
  const avgClass12Plus = metrics.length > 0
    ? metrics.reduce((sum, m) => sum + (Number(m.class_12_plus_pct) || 0), 0) / metrics.length
    : 0;
  
  // Referral totals
  const totalLeadsTarget = metrics.reduce((sum, m) => sum + (m.referral_leads_target || 0), 0);
  const totalLeadsAchieved = metrics.reduce((sum, m) => sum + (m.referral_leads_achieved || 0), 0);
  
  // SOP averages
  const avgSOP = metrics.length > 0
    ? metrics.reduce((sum, m) => sum + (Number(m.sop_avg_ontime_pct) || 0), 0) / metrics.length
    : 0;
  
  // Quality averages
  const avgQuality = auditData.length > 0
    ? auditData.reduce((sum, a) => sum + (a.overall_score || 0), 0) / auditData.length
    : 0;

  // Top and bottom performers
  const sortedByClass = [...metrics].sort((a, b) => 
    (Number(b.class_12_plus_pct) || 0) - (Number(a.class_12_plus_pct) || 0)
  );
  
  const topPerformers = sortedByClass.slice(0, 3).map(m => ({
    name: m.profiles?.name || 'Unknown',
    class12Plus: m.class_12_plus_pct,
    sop: m.sop_avg_ontime_pct,
  }));
  
  const bottomPerformers = sortedByClass.slice(-3).map(m => ({
    name: m.profiles?.name || 'Unknown',
    class12Plus: m.class_12_plus_pct,
    sop: m.sop_avg_ontime_pct,
  }));

  return {
    totalAgents,
    classConsumption: {
      avg12Plus: Math.round(avgClass12Plus * 100) / 100,
      target: 50,
      gapToTarget: Math.round((50 - avgClass12Plus) * 100) / 100,
    },
    referrals: {
      totalTarget: totalLeadsTarget,
      totalAchieved: totalLeadsAchieved,
      achievementRate: totalLeadsTarget > 0 
        ? Math.round((totalLeadsAchieved / totalLeadsTarget) * 100) 
        : 0,
    },
    sop: {
      averageCompliance: Math.round(avgSOP * 100) / 100,
      target: 95,
    },
    quality: {
      averageScore: Math.round(avgQuality * 100) / 100,
      totalAudits: auditData.length,
    },
    topPerformers,
    bottomPerformers,
    trendsAvailable: dprData.length > 0,
    dataPoints: dprData.length,
  };
}

function parseAnalysisToSlides(content: string, analysisType: string): any[] {
  const slides: any[] = [];
  
  // Title slide
  slides.push({
    type: 'title',
    title: `${analysisType.toUpperCase()} Performance Analysis`,
    subtitle: 'Monthly Review Presentation',
    date: new Date().toISOString().split('T')[0],
  });

  // Parse content into sections
  const sections = content.split(/(?=#{1,2}\s|Slide\s*\d|Executive|Key Metrics|Analysis|Insights|Action|Recommendations|Next)/gi);
  
  sections.forEach((section, index) => {
    if (section.trim().length < 20) return;
    
    // Extract title from section
    const titleMatch = section.match(/^#{1,2}\s*(.+?)(?:\n|$)|^(Executive Summary|Key Metrics|[A-Z][a-z]+ Analysis|Insights|Action Plan|Recommendations|Next Steps)/i);
    const title = titleMatch ? (titleMatch[1] || titleMatch[2]).trim() : `Section ${index + 1}`;
    
    // Extract bullet points
    const bullets = section
      .split('\n')
      .filter(line => line.trim().startsWith('-') || line.trim().startsWith('•') || line.trim().match(/^\d+\./))
      .map(line => line.replace(/^[-•\d.]+\s*/, '').trim())
      .filter(line => line.length > 0);

    if (bullets.length > 0 || section.trim().length > 50) {
      slides.push({
        type: 'content',
        title,
        bullets: bullets.length > 0 ? bullets : [section.replace(/#{1,2}\s*.+?\n/, '').trim().slice(0, 500)],
      });
    }
  });

  // Ensure we have at least basic slides
  if (slides.length < 3) {
    slides.push({
      type: 'content',
      title: 'Analysis Summary',
      bullets: [content.slice(0, 1000)],
    });
  }

  // Add closing slide
  slides.push({
    type: 'closing',
    title: 'Next Steps',
    bullets: [
      'Review action items with team leaders',
      'Schedule follow-up sessions',
      'Track KPIs weekly',
      'Report progress in next review',
    ],
  });

  return slides;
}
