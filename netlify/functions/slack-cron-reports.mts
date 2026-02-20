// Slack Scheduled Reports - Daily Automated Report Delivery
// Runs daily at 6 PM UTC (2 AM PHT) to post DPR summaries and quality metrics to Slack

import type { Config } from '@netlify/functions';
import {
  postMessage,
  headerBlock,
  sectionBlock,
  fieldsBlock,
  dividerBlock,
  contextBlock,
} from './lib/slack-client.mts';
import {
  getTodayDprReports,
  getRecentAudits,
  getPendingCoachingTickets,
  getOpenTickets,
  getActiveSlaBreach,
} from './lib/supabase.mts';

export default async (req: Request) => {
  console.log('Running daily Slack report automation');

  const channel = Netlify.env.get('SLACK_REPORTS_CHANNEL') || Netlify.env.get('SLACK_DEFAULT_CHANNEL');
  if (!channel) {
    console.error('No Slack channel configured for reports');
    return;
  }

  const botToken = Netlify.env.get('SLACK_BOT_TOKEN');
  if (!botToken) {
    console.error('SLACK_BOT_TOKEN not configured - skipping report');
    return;
  }

  try {
    // Gather all daily data
    const [dprReports, audits, coachingSessions, openTickets, slaBreaches] = await Promise.all([
      getTodayDprReports(),
      getRecentAudits(20),
      getPendingCoachingTickets(50),
      getOpenTickets(100),
      getActiveSlaBreach(),
    ]);

    // Calculate DPR metrics
    const dprAgentCount = new Set(dprReports.map((r: Record<string, unknown>) => r.agent_id)).size;
    const avgClass12Plus = dprReports.length
      ? (dprReports.reduce((s: number, r: Record<string, unknown>) => s + ((r.class_12_plus_pct as number) || 0), 0) / dprReports.length).toFixed(1)
      : '0';
    const avgSop = dprReports.length
      ? (dprReports.reduce((s: number, r: Record<string, unknown>) => s + ((r.sop_total_score as number) || 0), 0) / dprReports.length).toFixed(1)
      : '0';

    // Calculate quality metrics
    const todayAudits = audits.filter((a: Record<string, unknown>) => {
      const auditDate = new Date(a.created_at as string).toISOString().split('T')[0];
      return auditDate === new Date().toISOString().split('T')[0];
    });
    const avgQualityScore = todayAudits.length
      ? (todayAudits.reduce((s: number, a: Record<string, unknown>) => s + ((a.overall_score as number) || 0), 0) / todayAudits.length).toFixed(1)
      : 'N/A';

    // Coaching stats
    const pendingCoaching = coachingSessions.filter((s: Record<string, unknown>) => s.status === 'pending').length;
    const scheduledCoaching = coachingSessions.filter((s: Record<string, unknown>) => s.status === 'scheduled').length;

    // Build and send the daily report
    const dateStr = new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const blocks = [
      headerBlock(':newspaper: Daily Operations Report'),
      sectionBlock(`*${dateStr}*`),
      dividerBlock(),

      // DPR Section
      headerBlock(':chart_with_upwards_trend: Daily Performance Review'),
      fieldsBlock([
        `*Agents Reported:*\n${dprAgentCount}`,
        `*Total DPR Records:*\n${dprReports.length}`,
        `*Avg Class 12+:*\n${avgClass12Plus}%`,
        `*Avg SOP Score:*\n${avgSop}%`,
      ]),
      dividerBlock(),

      // Quality Section
      headerBlock(':mag: Quality Metrics'),
      fieldsBlock([
        `*Audits Today:*\n${todayAudits.length}`,
        `*Avg Quality Score:*\n${avgQualityScore}${avgQualityScore !== 'N/A' ? '%' : ''}`,
        `*Total Recent Audits:*\n${audits.length}`,
        `*Score Status:*\n${Number(avgQualityScore) >= 75 ? ':large_green_circle: Above Target' : Number(avgQualityScore) >= 50 ? ':large_yellow_circle: Below Target' : avgQualityScore === 'N/A' ? ':white_circle: No Data' : ':red_circle: Critical'}`,
      ]),
      dividerBlock(),

      // Coaching Section
      headerBlock(':mortar_board: Coaching Status'),
      fieldsBlock([
        `*Pending Sessions:*\n${pendingCoaching}`,
        `*Scheduled Sessions:*\n${scheduledCoaching}`,
        `*Total Active:*\n${coachingSessions.length}`,
        `*Action Needed:*\n${pendingCoaching > 0 ? ':warning: ' + pendingCoaching + ' pending' : ':white_check_mark: All good'}`,
      ]),
      dividerBlock(),

      // Operations Section
      headerBlock(':ticket: Operations Overview'),
      fieldsBlock([
        `*Open Tickets:*\n${openTickets.length}`,
        `*SLA Breaches:*\n${slaBreaches.length > 0 ? ':rotating_light: ' + slaBreaches.length : ':white_check_mark: None'}`,
      ]),

      ...(slaBreaches.length > 0
        ? [
            sectionBlock(
              `:warning: *${slaBreaches.length} active SLA breach${slaBreaches.length > 1 ? 'es' : ''} require attention*`
            ),
          ]
        : []),

      dividerBlock(),
      contextBlock([
        `Generated automatically at ${new Date().toLocaleTimeString()} UTC | 51Talk AssistHub`,
      ]),
    ];

    await postMessage(channel, `Daily Operations Report - ${dateStr}`, blocks);
    console.log('Daily report posted successfully');
  } catch (err) {
    console.error('Daily report error:', err);

    // Post error notification
    try {
      await postMessage(channel, 'Daily report generation failed', [
        sectionBlock(
          ':x: *Daily Report Failed*\nThe automated daily report could not be generated. Please check the logs.'
        ),
        contextBlock([`Error at ${new Date().toLocaleTimeString()} UTC`]),
      ]);
    } catch {
      // Silently fail - don't throw from error handler
    }
  }
};

export const config: Config = {
  schedule: '0 18 * * *', // 6 PM UTC daily (2 AM PHT next day)
};
