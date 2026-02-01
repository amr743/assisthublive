import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface CoachingNotificationRequest {
  agent_id: string;
  agent_name: string;
  agent_email: string;
  overall_score: number;
  coaching_points: Array<{
    title: string;
    description: string;
    priority: string;
    category: string;
  }>;
  coaching_minutes: number;
  auditor_name: string;
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const {
      agent_id,
      agent_name,
      agent_email,
      overall_score,
      coaching_points,
      coaching_minutes,
      auditor_name,
    }: CoachingNotificationRequest = await req.json();

    // Validate required fields
    if (!agent_email || !agent_name || overall_score === undefined) {
      throw new Error("Missing required fields: agent_email, agent_name, overall_score");
    }

    // Determine if this is a low score (below 70%)
    const isLowScore = overall_score < 70;
    const scoreColor = overall_score >= 75 ? "#22c55e" : overall_score >= 50 ? "#eab308" : "#ef4444";
    const urgencyLabel = overall_score < 50 ? "URGENT: " : overall_score < 70 ? "ACTION REQUIRED: " : "";

    // Get high priority coaching points
    const highPriorityPoints = coaching_points.filter(p => p.priority === "high");
    const priorityPointsHtml = highPriorityPoints.length > 0 
      ? highPriorityPoints.map(p => `
        <li style="margin-bottom: 10px; padding: 10px; background-color: #fef2f2; border-left: 4px solid #ef4444; border-radius: 4px;">
          <strong>${p.title}</strong>
          <p style="margin: 5px 0 0 0; color: #666; font-size: 14px;">${p.description}</p>
        </li>
      `).join("")
      : "<li>No high-priority coaching points</li>";

    // Build coaching points list
    const coachingPointsHtml = coaching_points.map(p => `
      <li style="margin-bottom: 10px; padding: 10px; background-color: ${p.priority === 'high' ? '#fef2f2' : p.priority === 'medium' ? '#fffbeb' : '#f0fdf4'}; border-left: 4px solid ${p.priority === 'high' ? '#ef4444' : p.priority === 'medium' ? '#eab308' : '#22c55e'}; border-radius: 4px;">
        <strong>${p.title}</strong>
        <span style="display: inline-block; margin-left: 8px; padding: 2px 8px; font-size: 11px; border-radius: 12px; background-color: ${p.priority === 'high' ? '#ef4444' : p.priority === 'medium' ? '#eab308' : '#22c55e'}; color: white;">${p.priority.toUpperCase()}</span>
        <p style="margin: 5px 0 0 0; color: #666; font-size: 14px;">${p.description}</p>
        <p style="margin: 5px 0 0 0; color: #999; font-size: 12px;">Category: ${p.category.replace(/_/g, ' ')}</p>
      </li>
    `).join("");

    const emailHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5;">
      <table role="presentation" style="width: 100%; border-collapse: collapse;">
        <tr>
          <td align="center" style="padding: 40px 20px;">
            <table role="presentation" style="width: 100%; max-width: 600px; border-collapse: collapse; background-color: white; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
              
              <!-- Header -->
              <tr>
                <td style="background: linear-gradient(135deg, #0ea5e9 0%, #3b82f6 100%); padding: 30px 40px; text-align: center;">
                  <h1 style="margin: 0; color: white; font-size: 24px; font-weight: 700;">
                    51Talk Quality Analyst
                  </h1>
                  <p style="margin: 10px 0 0 0; color: rgba(255,255,255,0.9); font-size: 14px;">
                    ${urgencyLabel}New Coaching Ticket Assigned
                  </p>
                </td>
              </tr>
              
              <!-- Score Section -->
              <tr>
                <td style="padding: 30px 40px; text-align: center; border-bottom: 1px solid #e5e5e5;">
                  <p style="margin: 0 0 10px 0; color: #666; font-size: 14px;">Your Quality Score</p>
                  <div style="display: inline-block; width: 100px; height: 100px; border-radius: 50%; background: conic-gradient(${scoreColor} ${overall_score * 3.6}deg, #e5e5e5 0deg); position: relative;">
                    <div style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 80px; height: 80px; border-radius: 50%; background: white; display: flex; align-items: center; justify-content: center;">
                      <span style="font-size: 28px; font-weight: 700; color: ${scoreColor};">${overall_score}%</span>
                    </div>
                  </div>
                  <p style="margin: 15px 0 0 0; color: ${scoreColor}; font-weight: 600;">
                    ${overall_score >= 75 ? "Good Performance" : overall_score >= 50 ? "Needs Improvement" : "Requires Immediate Attention"}
                  </p>
                </td>
              </tr>
              
              <!-- Greeting -->
              <tr>
                <td style="padding: 30px 40px 20px 40px;">
                  <p style="margin: 0; color: #333; font-size: 16px;">
                    Hi <strong>${agent_name}</strong>,
                  </p>
                  <p style="margin: 15px 0 0 0; color: #666; font-size: 14px; line-height: 1.6;">
                    A new coaching ticket has been assigned to you by <strong>${auditor_name}</strong>. 
                    Please review the coaching points below and schedule your ${coaching_minutes}-minute coaching session.
                  </p>
                </td>
              </tr>
              
              ${isLowScore && highPriorityPoints.length > 0 ? `
              <!-- Priority Alert -->
              <tr>
                <td style="padding: 0 40px 20px 40px;">
                  <div style="background-color: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 15px;">
                    <p style="margin: 0; color: #dc2626; font-weight: 600; font-size: 14px;">⚠️ High Priority Items Requiring Attention</p>
                    <ul style="margin: 10px 0 0 0; padding-left: 0; list-style: none;">
                      ${priorityPointsHtml}
                    </ul>
                  </div>
                </td>
              </tr>
              ` : ""}
              
              <!-- Coaching Points -->
              <tr>
                <td style="padding: 0 40px 30px 40px;">
                  <h3 style="margin: 0 0 15px 0; color: #333; font-size: 16px;">📋 Coaching Points</h3>
                  <ul style="margin: 0; padding-left: 0; list-style: none;">
                    ${coachingPointsHtml}
                  </ul>
                </td>
              </tr>
              
              <!-- Session Info -->
              <tr>
                <td style="padding: 0 40px 30px 40px;">
                  <div style="background-color: #f0f9ff; border-radius: 8px; padding: 20px; text-align: center;">
                    <p style="margin: 0; color: #0369a1; font-size: 14px;">
                      ⏱️ Estimated coaching session: <strong>${coaching_minutes} minutes</strong>
                    </p>
                    <p style="margin: 10px 0 0 0; color: #666; font-size: 13px;">
                      Please check your Coaching Hub for full details and scheduling options.
                    </p>
                  </div>
                </td>
              </tr>
              
              <!-- Footer -->
              <tr>
                <td style="background-color: #f9fafb; padding: 20px 40px; text-align: center; border-top: 1px solid #e5e5e5;">
                  <p style="margin: 0; color: #999; font-size: 12px;">
                    This is an automated notification from 51Talk Quality Analyst.
                  </p>
                  <p style="margin: 5px 0 0 0; color: #999; font-size: 12px;">
                    © 2026 51Talk Adult LOB - Quality Assurance Team
                  </p>
                </td>
              </tr>
              
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
    `;

    console.log(`Sending coaching notification to ${agent_email} for score ${overall_score}%`);

    const emailResponse = await resend.emails.send({
      from: "51Talk QA <noreply@resend.dev>",
      to: [agent_email],
      subject: `${urgencyLabel}Coaching Ticket Assigned - Quality Score: ${overall_score}%`,
      html: emailHtml,
    });

    console.log("Email sent successfully:", emailResponse);

    return new Response(JSON.stringify({ 
      success: true, 
      message: "Notification sent",
      email_id: emailResponse.data?.id 
    }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error in send-coaching-notification function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
