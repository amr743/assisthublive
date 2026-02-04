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

    const { reportType, period, teamId } = await req.json();

    // Validate report type
    const validReportTypes = ['class_consumption', 'referrals', 'sop', 'dpr', 'quality'];
    if (!validReportTypes.includes(reportType)) {
      return new Response(JSON.stringify({ error: "Invalid report type" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch metrics data based on user's hierarchy access
    const { data: accessibleIds } = await supabaseClient.rpc('get_hierarchy_members', { _user_id: user.id });

    let metricsData: any[] = [];
    let reportTitle = '';
    let headers: string[] = [];

    // Fetch data based on report type
    switch (reportType) {
      case 'class_consumption':
        reportTitle = 'Class Consumption Report';
        headers = ['Agent Name', 'Team', 'Total Leads', '>=1%', '>=8%', '>=12%', 'AI Insight'];
        
        const { data: classData } = await supabaseClient
          .from('agent_metrics')
          .select('*, profiles:user_id(name, crm_name, teams:team_id(name))')
          .in('user_id', accessibleIds || []);
        
        metricsData = (classData || []).map(m => ({
          agentName: m.profiles?.name || 'Unknown',
          team: m.profiles?.teams?.name || 'N/A',
          totalLeads: m.total_leads || 0,
          class1Plus: `${m.class_1_plus_pct || 0}%`,
          class8Plus: `${m.class_8_plus_pct || 0}%`,
          class12Plus: `${m.class_12_plus_pct || 0}%`,
        }));
        break;

      case 'referrals':
        reportTitle = 'Referrals Report';
        headers = ['Agent Name', 'Team', 'Leads Target', 'Leads Achieved', 'Paid Target', 'Paid Achieved', '%', 'AI Insight'];
        
        const { data: refData } = await supabaseClient
          .from('agent_metrics')
          .select('*, profiles:user_id(name, crm_name, teams:team_id(name))')
          .in('user_id', accessibleIds || []);
        
        metricsData = (refData || []).map(m => ({
          agentName: m.profiles?.name || 'Unknown',
          team: m.profiles?.teams?.name || 'N/A',
          leadsTarget: m.referral_leads_target || 0,
          leadsAchieved: m.referral_leads_achieved || 0,
          paidTarget: m.referral_paid_target || 0,
          paidAchieved: m.referral_paid_achieved || 0,
          percentage: m.referral_leads_target ? 
            `${Math.round((m.referral_leads_achieved || 0) / m.referral_leads_target * 100)}%` : '0%',
        }));
        break;

      case 'sop':
        reportTitle = 'SOP Compliance Report';
        headers = ['Agent Name', 'Team', 'First Call %', 'Absence %', 'Class Interruption %', 'SOP Total', 'AI Insight'];
        
        const { data: sopData } = await supabaseClient
          .from('agent_metrics')
          .select('*, profiles:user_id(name, crm_name, teams:team_id(name))')
          .in('user_id', accessibleIds || []);
        
        metricsData = (sopData || []).map(m => ({
          agentName: m.profiles?.name || 'Unknown',
          team: m.profiles?.teams?.name || 'N/A',
          firstCall: `${m.sop_first_call_ontime_pct || 0}%`,
          absence: `${m.sop_absence_ontime_pct || 0}%`,
          classInterruption: `${m.sop_class_interruption_ontime_pct || 0}%`,
          sopTotal: `${m.sop_avg_ontime_pct || 0}%`,
        }));
        break;

      case 'dpr':
        reportTitle = 'Daily Performance Review (DPR)';
        headers = ['Agent Name', 'Team', 'Class 12+%', 'Referrals', 'SOP First Call', 'SOP Absence', 'SOP CI', 'SOP Total', 'Quality', 'AI Insight'];
        
        const { data: dprData } = await supabaseClient
          .from('dpr_reports')
          .select('*, profiles:agent_id(name, crm_name, teams:team_id(name))')
          .in('agent_id', accessibleIds || [])
          .order('report_date', { ascending: false })
          .limit(100);
        
        metricsData = (dprData || []).map(m => ({
          agentName: m.profiles?.name || 'Unknown',
          team: m.profiles?.teams?.name || 'N/A',
          class12Plus: `${m.class_12_plus_pct || 0}%`,
          referrals: `${m.referral_leads_achieved || 0}/${m.referral_leads_target || 0}`,
          sopFirstCall: `${m.sop_first_call_pct || 0}%`,
          sopAbsence: `${m.sop_absence_pct || 0}%`,
          sopCI: `${m.sop_class_interruption_pct || 0}%`,
          sopTotal: `${m.sop_total_score || 0}%`,
          quality: `${m.quality_score || 0}%`,
        }));
        break;

      case 'quality':
        reportTitle = 'Quality Audit Report';
        headers = ['Agent Name', 'Team', 'Total Audits', 'Avg Score', 'Coaching Pending', 'Coaching Completed', 'AI Insight'];
        
        const { data: qualityData } = await supabaseClient
          .from('agent_metrics')
          .select('*, profiles:user_id(name, crm_name, teams:team_id(name))')
          .in('user_id', accessibleIds || []);
        
        metricsData = (qualityData || []).map(m => ({
          agentName: m.profiles?.name || 'Unknown',
          team: m.profiles?.teams?.name || 'N/A',
          totalAudits: m.total_audits || 0,
          avgScore: `${m.quality_score_avg || 0}%`,
          coachingPending: m.coaching_tickets_pending || 0,
          coachingCompleted: m.coaching_tickets_completed || 0,
        }));
        break;
    }

    // Generate AI insights for each row
    const aiInsights = await generateAIInsights(metricsData, reportType);

    // Combine data with AI insights
    const enrichedData = metricsData.map((row, idx) => ({
      ...row,
      aiInsight: aiInsights[idx] || 'No insight available',
    }));

    // Generate CSV content
    const csvContent = generateCSV(headers, enrichedData);

    // Store report in database
    await supabaseClient.from('ai_generated_reports').insert({
      report_title: reportTitle,
      report_type: 'excel',
      generated_by: user.id,
      content_json: { data: enrichedData, headers },
      analysis_type: reportType,
      report_period_start: period?.start || null,
      report_period_end: period?.end || null,
      status: 'completed',
    });

    return new Response(JSON.stringify({ 
      success: true,
      reportTitle,
      headers,
      data: enrichedData,
      csv: csvContent,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error: unknown) {
    console.error("Generate Excel Report Error:", error);
    const errorMessage = error instanceof Error ? error.message : "Internal server error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

async function generateAIInsights(data: any[], reportType: string): Promise<string[]> {
  if (data.length === 0) return [];

  const systemPrompt = `You are a performance analyst. For each agent's metrics, provide a ONE SENTENCE insight highlighting their performance status and a brief recommendation. Be constructive and actionable.`;

  const userPrompt = `Report Type: ${reportType}
Data to analyze:
${JSON.stringify(data, null, 2)}

Provide a brief insight for each agent in JSON array format: ["insight1", "insight2", ...]`;

  try {
    const { response, usedFallback } = await callAIWithFallback({
      model: "google/gemini-3-flash-preview",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: 2000,
    });

    const result = await parseAIResponse(response);
    const content = result.choices?.[0]?.message?.content || "[]";
    
    // Parse the JSON array from the response
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    
    return data.map(() => "Performance within expected range");
  } catch (error) {
    console.error("AI Insight generation error:", error);
    return data.map(() => "Unable to generate insight");
  }
}

function generateCSV(headers: string[], data: any[]): string {
  const headerRow = headers.join(',');
  const dataRows = data.map(row => {
    return headers.map(header => {
      const key = header.toLowerCase().replace(/[^a-z0-9]/g, '');
      const value = Object.entries(row).find(([k]) => 
        k.toLowerCase().replace(/[^a-z0-9]/g, '').includes(key.slice(0, 5))
      )?.[1] || '';
      // Escape commas and quotes in CSV
      const strValue = String(value);
      if (strValue.includes(',') || strValue.includes('"')) {
        return `"${strValue.replace(/"/g, '""')}"`;
      }
      return strValue;
    }).join(',');
  });
  
  return [headerRow, ...dataRows].join('\n');
}
