// Supabase Admin Client for Netlify Functions
// Uses service role key to bypass RLS for backend operations

import { createClient, SupabaseClient } from '@supabase/supabase-js';

let supabaseAdmin: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (supabaseAdmin) return supabaseAdmin;

  const supabaseUrl =
    Netlify.env.get('SUPABASE_URL') || Netlify.env.get('VITE_SUPABASE_URL') || '';
  const serviceRoleKey = Netlify.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured');
  }

  supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return supabaseAdmin;
}

// ─── Ticket Queries ────────────────────────────────────────────────

export async function getTicketById(id: string) {
  const { data, error } = await getSupabaseAdmin()
    .from('tickets')
    .select('*')
    .eq('id', id)
    .single();
  if (error) throw error;
  return data;
}

export async function getOpenTickets(limit = 10) {
  const { data, error } = await getSupabaseAdmin()
    .from('tickets')
    .select('*')
    .in('status', ['open', 'in_progress'])
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function createTicket(ticket: {
  title: string;
  description?: string;
  type: string;
  priority: string;
  created_by?: string;
}) {
  const { data, error } = await getSupabaseAdmin()
    .from('tickets')
    .insert({
      ...ticket,
      status: 'open',
      created_at: new Date().toISOString(),
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateTicketStatus(id: string, status: string, assignedTo?: string) {
  const update: Record<string, unknown> = { status };
  if (assignedTo) {
    update.assigned_to = assignedTo;
    update.assigned_at = new Date().toISOString();
  }
  const { data, error } = await getSupabaseAdmin()
    .from('tickets')
    .update(update)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

// ─── Coaching Queries ──────────────────────────────────────────────

export async function getPendingCoachingTickets(limit = 10) {
  const { data, error } = await getSupabaseAdmin()
    .from('coaching_tickets')
    .select('*')
    .in('status', ['pending', 'scheduled'])
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function getUpcomingCoachingSessions(hoursAhead = 24) {
  const now = new Date();
  const future = new Date(now.getTime() + hoursAhead * 60 * 60 * 1000);
  const { data, error } = await getSupabaseAdmin()
    .from('coaching_tickets')
    .select('*')
    .eq('status', 'scheduled')
    .gte('scheduled_date', now.toISOString())
    .lte('scheduled_date', future.toISOString())
    .order('scheduled_date', { ascending: true });
  if (error) throw error;
  return data || [];
}

// ─── DPR / Report Queries ──────────────────────────────────────────

export async function getTodayDprReports() {
  const today = new Date().toISOString().split('T')[0];
  const { data, error } = await getSupabaseAdmin()
    .from('dpr_reports')
    .select('*')
    .eq('report_date', today)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getDprReportsByDateRange(startDate: string, endDate: string) {
  const { data, error } = await getSupabaseAdmin()
    .from('dpr_reports')
    .select('*')
    .gte('report_date', startDate)
    .lte('report_date', endDate)
    .order('report_date', { ascending: false });
  if (error) throw error;
  return data || [];
}

// ─── Quality Audit Queries ─────────────────────────────────────────

export async function getRecentAudits(limit = 10) {
  const { data, error } = await getSupabaseAdmin()
    .from('call_audits')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function getAuditsByDateRange(startDate: string, endDate: string) {
  const { data, error } = await getSupabaseAdmin()
    .from('call_audits')
    .select('*')
    .gte('created_at', startDate)
    .lte('created_at', endDate + 'T23:59:59')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data || [];
}

// ─── Agent / Profile Queries ───────────────────────────────────────

export async function getAgentProfile(userId: string) {
  const { data, error } = await getSupabaseAdmin()
    .from('profiles')
    .select('*')
    .eq('user_id', userId)
    .single();
  if (error) throw error;
  return data;
}

export async function getAgentsByTeam(teamId: string) {
  const { data, error } = await getSupabaseAdmin()
    .from('profiles')
    .select('*')
    .eq('team_id', teamId);
  if (error) throw error;
  return data || [];
}

export async function getProfileByEmail(email: string) {
  const { data, error } = await getSupabaseAdmin()
    .from('profiles')
    .select('*')
    .eq('email', email)
    .single();
  if (error) return null;
  return data;
}

export async function getAgentRole(userId: string): Promise<string | null> {
  const { data, error } = await getSupabaseAdmin()
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .single();
  if (error || !data) return null;
  return (data as { role: string }).role;
}

// ─── Knowledge Base Queries ────────────────────────────────────────

export async function searchKbArticles(query: string, limit = 5) {
  const { data, error } = await getSupabaseAdmin()
    .from('kb_articles')
    .select('id, title, content, category_id, status')
    .eq('status', 'published')
    .ilike('title', `%${query}%`)
    .limit(limit);
  if (error) throw error;
  return data || [];
}

// ─── Metrics Queries ───────────────────────────────────────────────

export async function getLatestMetricsSnapshot() {
  const { data, error } = await getSupabaseAdmin()
    .from('metrics_snapshots')
    .select('*')
    .order('import_date', { ascending: false })
    .limit(1)
    .single();
  if (error) return null;
  return data;
}

// ─── SLA Tracking ──────────────────────────────────────────────────

export async function getActiveSlaBreach() {
  const { data, error } = await getSupabaseAdmin()
    .from('sla_breach_tracking')
    .select('*')
    .eq('resolved', false)
    .order('created_at', { ascending: false });
  if (error) return [];
  return data || [];
}

// ─── Slack Connection Store ────────────────────────────────────────
// Stores Slack workspace tokens and config in sync_history for simplicity

export async function storeSlackConnection(teamId: string, connectionData: Record<string, unknown>) {
  const { error } = await getSupabaseAdmin()
    .from('sync_history')
    .insert({
      sync_type: 'slack_oauth',
      status: 'completed',
      records_processed: 1,
      details: {
        team_id: teamId,
        ...connectionData,
        connected_at: new Date().toISOString(),
      },
    });
  if (error) throw error;
}

export async function getSlackConnection(teamId: string) {
  const { data, error } = await getSupabaseAdmin()
    .from('sync_history')
    .select('details')
    .eq('sync_type', 'slack_oauth')
    .order('completed_at', { ascending: false })
    .limit(1)
    .single();
  if (error) return null;
  return data?.details as Record<string, unknown> | null;
}
