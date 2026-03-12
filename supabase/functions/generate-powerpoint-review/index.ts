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

    const { analysisType, period } = await req.json();

    const validAnalysisTypes = ['swot', 'tows', 'pdca', 'dmaic', 'root_cause'];
    if (!validAnalysisTypes.includes(analysisType)) {
      return new Response(JSON.stringify({ error: "Invalid analysis type" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch hierarchy members
    const { data: accessibleIds } = await supabaseClient.rpc('get_hierarchy_members', { _user_id: user.id });

    // Fetch data in parallel
    const [metricsResult, dprResult, auditResult] = await Promise.all([
      supabaseClient
        .from('agent_metrics')
        .select('*, profiles:user_id(name, crm_name, teams:team_id(name))')
        .in('user_id', accessibleIds || []),
      supabaseClient
        .from('dpr_reports')
        .select('*')
        .in('agent_id', accessibleIds || [])
        .order('report_date', { ascending: false })
        .limit(500),
      supabaseClient
        .from('call_audits')
        .select('agent_id, overall_score, created_at, ai_analysis, transcript, coaching_data, status')
        .in('agent_id', accessibleIds || [])
        .order('created_at', { ascending: false })
        .limit(100),
    ]);

    const metricsData = metricsResult.data || [];
    const dprData = dprResult.data || [];
    const auditData = auditResult.data || [];

    // Extract quotes and insights from call audits
    const callQuotes = extractCallQuotes(auditData);
    const aggregateMetrics = calculateAggregates(metricsData, dprData, auditData);

    // Generate analysis using AI with structured output request
    const analysisPrompt = buildAnalysisPrompt(analysisType, period, aggregateMetrics, callQuotes);

    const { response, usedFallback } = await callAIWithFallback({
      model: "google/gemini-3-flash-preview",
      messages: [
        { role: "system", content: LEAN_SIX_SIGMA_SYSTEM_PROMPT },
        { role: "user", content: analysisPrompt },
      ],
      temperature: 0.7,
      max_tokens: 6000,
    });

    const result = await parseAIResponse(response);
    const analysisContent = result.choices?.[0]?.message?.content || "";

    // Parse AI response into structured slides
    const slides = parseAnalysisToSlides(analysisContent, analysisType, aggregateMetrics, callQuotes);

    // Store the generated report
    const { data: reportRecord, error: insertError } = await supabaseClient
      .from('ai_generated_reports')
      .insert({
        report_title: `${analysisType.toUpperCase()} Analysis - ${period?.label || 'Monthly'} Review`,
        report_type: 'powerpoint',
        generated_by: user.id,
        content_json: { slides, rawAnalysis: analysisContent, aggregateMetrics, callQuotes },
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
      callQuotes,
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

// ─── Call Quotes Extraction ───

interface CallQuote {
  agentName: string;
  score: number | null;
  summary: string;
  strengths: string[];
  improvements: string[];
  date: string;
}

function extractCallQuotes(auditData: any[]): CallQuote[] {
  const quotes: CallQuote[] = [];

  for (const audit of auditData) {
    const ai = audit.ai_analysis as any;
    if (!ai) continue;

    const agentName = audit.agent_id?.slice(0, 8) || 'Agent';
    const quote: CallQuote = {
      agentName,
      score: audit.overall_score,
      summary: ai.summary || ai.executive_summary || '',
      strengths: Array.isArray(ai.strengths) ? ai.strengths.slice(0, 3) : [],
      improvements: Array.isArray(ai.improvements) ? ai.improvements.slice(0, 3) : [],
      date: audit.created_at?.split('T')[0] || '',
    };

    if (quote.summary || quote.strengths.length > 0) {
      quotes.push(quote);
    }

    if (quotes.length >= 10) break;
  }

  return quotes;
}

// ─── System Prompt ───

const LEAN_SIX_SIGMA_SYSTEM_PROMPT = `You are a Lean Six Sigma Black Belt analyst specializing in contact center performance optimization for 51Talk.

Your task is to create a comprehensive performance review analysis. You MUST respond with valid JSON only — no markdown, no code fences.

Response format (JSON):
{
  "executiveSummary": "2-3 sentence overview",
  "sections": [
    {
      "title": "Section Title",
      "type": "analysis|metrics|quotes|action_plan",
      "layout": "full|two_column|grid",
      "content": ["Bullet point 1", "Bullet point 2"],
      "leftColumn": ["Left items (for two_column)"],
      "rightColumn": ["Right items (for two_column)"],
      "metrics": [{"label": "KPI Name", "value": "85%", "target": "90%", "status": "warning"}],
      "highlights": ["Key insight 1"]
    }
  ],
  "actionItems": [
    {"action": "Description", "owner": "Role", "timeline": "1 week", "priority": "high|medium|low"}
  ],
  "nextPeriodTargets": [
    {"kpi": "KPI Name", "current": "85%", "target": "90%"}
  ]
}

Frameworks:
- SWOT: Strengths, Weaknesses, Opportunities, Threats
- TOWS: SO/ST/WO/WT strategic matrix
- PDCA: Plan-Do-Check-Act cycle
- DMAIC: Define-Measure-Analyze-Improve-Control
- Root Cause: 5 Whys, Fishbone, Pareto

Include specific metrics and percentages. Be actionable and constructive.
When call audit quotes are provided, reference them as evidence for your analysis points.`;

// ─── Prompt Builder ───

function buildAnalysisPrompt(analysisType: string, period: any, metrics: any, quotes: CallQuote[]): string {
  const methodologyGuides: Record<string, string> = {
    swot: `Create a SWOT Analysis with sections for Strengths, Weaknesses, Opportunities, and Threats. Use two_column layout for S/W and O/T pairs.`,
    tows: `Create a TOWS Strategic Matrix with SO, ST, WO, WT strategies. Use two_column layout.`,
    pdca: `Apply PDCA Cycle with Plan, Do, Check, Act sections.`,
    dmaic: `Follow DMAIC: Define, Measure, Analyze, Improve, Control.`,
    root_cause: `Root Cause Analysis: Identify top 3 gaps, apply 5 Whys, create fishbone categories (People, Process, Technology, Environment), Pareto analysis.`,
  };

  const quotesSection = quotes.length > 0 ? `
Call Audit Insights (use as evidence):
${quotes.slice(0, 5).map((q, i) => `${i + 1}. Agent: ${q.agentName} | Score: ${q.score ?? 'N/A'} | Date: ${q.date}
   Summary: ${q.summary}
   Strengths: ${q.strengths.join('; ')}
   Improvements: ${q.improvements.join('; ')}`).join('\n')}` : '';

  return `Analysis: ${analysisType.toUpperCase()}
Period: ${period?.label || 'Current Month'}

Team Performance Data:
${JSON.stringify(metrics, null, 2)}
${quotesSection}

${methodologyGuides[analysisType]}

Create 6-8 sections covering the framework. Include specific numbers. Reference call audit data where relevant. Return valid JSON only.`;
}

// ─── Aggregates ───

function calculateAggregates(metrics: any[], dprData: any[], auditData: any[]): any {
  const totalAgents = metrics.length;

  const avgClass12Plus = metrics.length > 0
    ? metrics.reduce((sum, m) => sum + (Number(m.class_12_plus_pct) || 0), 0) / metrics.length : 0;

  const totalLeadsTarget = metrics.reduce((sum, m) => sum + (m.referral_leads_target || 0), 0);
  const totalLeadsAchieved = metrics.reduce((sum, m) => sum + (m.referral_leads_achieved || 0), 0);

  const avgSOP = metrics.length > 0
    ? metrics.reduce((sum, m) => sum + (Number(m.sop_avg_ontime_pct) || 0), 0) / metrics.length : 0;

  const avgQuality = auditData.length > 0
    ? auditData.reduce((sum, a) => sum + (a.overall_score || 0), 0) / auditData.length : 0;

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
        ? Math.round((totalLeadsAchieved / totalLeadsTarget) * 100) : 0,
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

// ─── Slide Parser ───

function parseAnalysisToSlides(content: string, analysisType: string, metrics: any, quotes: CallQuote[]): any[] {
  const slides: any[] = [];

  // Title slide
  slides.push({
    type: 'title',
    title: `${analysisType.toUpperCase()} Performance Analysis`,
    subtitle: '51Talk Monthly Review',
    date: new Date().toISOString().split('T')[0],
  });

  // Metrics overview slide
  slides.push({
    type: 'metrics',
    title: 'Key Performance Indicators',
    metrics: [
      { label: 'Total Agents', value: String(metrics.totalAgents), target: '-', status: 'neutral' },
      { label: 'Class 12+%', value: `${metrics.classConsumption.avg12Plus}%`, target: `${metrics.classConsumption.target}%`, status: metrics.classConsumption.avg12Plus >= metrics.classConsumption.target ? 'success' : 'danger' },
      { label: 'Referral Achievement', value: `${metrics.referrals.achievementRate}%`, target: '100%', status: metrics.referrals.achievementRate >= 80 ? 'success' : metrics.referrals.achievementRate >= 50 ? 'warning' : 'danger' },
      { label: 'SOP Compliance', value: `${metrics.sop.averageCompliance}%`, target: `${metrics.sop.target}%`, status: metrics.sop.averageCompliance >= metrics.sop.target ? 'success' : 'warning' },
      { label: 'Quality Score', value: `${metrics.quality.averageScore}`, target: '85', status: metrics.quality.averageScore >= 85 ? 'success' : 'warning' },
      { label: 'Total Audits', value: String(metrics.quality.totalAudits), target: '-', status: 'neutral' },
    ],
  });

  // Top/Bottom performers slide
  if (metrics.topPerformers.length > 0) {
    slides.push({
      type: 'two_column',
      title: 'Performance Rankings',
      leftTitle: '🏆 Top Performers',
      leftColumn: metrics.topPerformers.map((p: any) => `${p.name}: Class 12+% = ${p.class12Plus ?? 'N/A'}%, SOP = ${p.sop ?? 'N/A'}%`),
      rightTitle: '⚠️ Needs Improvement',
      rightColumn: metrics.bottomPerformers.map((p: any) => `${p.name}: Class 12+% = ${p.class12Plus ?? 'N/A'}%, SOP = ${p.sop ?? 'N/A'}%`),
    });
  }

  // Try to parse AI JSON response
  let aiData: any = null;
  try {
    // Strip markdown fences if present
    const cleaned = content.replace(/```json\s*/gi, '').replace(/```\s*/gi, '').trim();
    aiData = JSON.parse(cleaned);
  } catch {
    // Fallback: parse as text sections
    console.log("AI response was not JSON, parsing as text");
  }

  if (aiData) {
    // Executive summary slide
    if (aiData.executiveSummary) {
      slides.push({
        type: 'content',
        title: 'Executive Summary',
        bullets: [aiData.executiveSummary],
        highlights: true,
      });
    }

    // AI-generated sections
    if (Array.isArray(aiData.sections)) {
      for (const section of aiData.sections) {
        if (section.layout === 'two_column' && section.leftColumn && section.rightColumn) {
          slides.push({
            type: 'two_column',
            title: section.title,
            leftTitle: '',
            leftColumn: section.leftColumn,
            rightTitle: '',
            rightColumn: section.rightColumn,
          });
        } else {
          slides.push({
            type: 'content',
            title: section.title,
            bullets: section.content || section.highlights || [],
          });
        }
      }
    }

    // Action items slide
    if (Array.isArray(aiData.actionItems) && aiData.actionItems.length > 0) {
      slides.push({
        type: 'action_table',
        title: 'Action Plan',
        actions: aiData.actionItems,
      });
    }

    // Targets slide
    if (Array.isArray(aiData.nextPeriodTargets) && aiData.nextPeriodTargets.length > 0) {
      slides.push({
        type: 'targets',
        title: 'Next Period Targets',
        targets: aiData.nextPeriodTargets,
      });
    }
  } else {
    // Fallback text parsing
    const sections = content.split(/(?=#{1,2}\s|Slide\s*\d|Executive|Key Metrics|Analysis|Insights|Action|Recommendations|Next)/gi);
    for (const section of sections) {
      if (section.trim().length < 20) continue;
      const titleMatch = section.match(/^#{1,2}\s*(.+?)(?:\n|$)|^(Executive Summary|Key Metrics|[A-Z][a-z]+ Analysis|Insights|Action Plan|Recommendations|Next Steps)/i);
      const title = titleMatch ? (titleMatch[1] || titleMatch[2]).trim() : 'Analysis';
      const bullets = section.split('\n')
        .filter(line => line.trim().startsWith('-') || line.trim().startsWith('•') || line.trim().match(/^\d+\./))
        .map(line => line.replace(/^[-•\d.]+\s*/, '').trim())
        .filter(line => line.length > 0);
      if (bullets.length > 0) {
        slides.push({ type: 'content', title, bullets });
      }
    }
  }

  // Call audit quotes slide
  if (quotes.length > 0) {
    slides.push({
      type: 'quotes',
      title: 'Insights from Monitored Calls',
      quotes: quotes.slice(0, 4).map(q => ({
        text: q.summary || q.strengths[0] || 'No summary available',
        agent: q.agentName,
        score: q.score,
        date: q.date,
      })),
    });
  }

  // Closing slide
  slides.push({
    type: 'closing',
    title: 'Next Steps',
    bullets: [
      'Review action items with team leaders',
      'Schedule follow-up coaching sessions',
      'Track KPIs weekly against targets',
      'Report progress in next review cycle',
    ],
  });

  return slides;
}
