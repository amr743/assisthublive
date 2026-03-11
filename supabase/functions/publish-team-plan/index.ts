import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";
import { authenticateRequest, authErrorResponse, authorizeRole, getUserRole } from "../_shared/auth.ts";
import { validators, validationErrorResponse, sanitizeText, VALID_POOL_CATEGORIES } from "../_shared/validation.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const PUBLISH_ALLOWED_ROLES = [
  'admin', 'business_line_manager', 'operation_manager', 'team_leader', 'senior_agent'
];

interface PoolDistribution {
  pool: string;
  percentage: number;
}

interface ManualTask {
  title: string;
  description?: string;
  scheduledTime?: string;
}

interface PublishRequest {
  planDate: string;
  poolDistributions: PoolDistribution[];
  manualTasks?: ManualTask[];
  targetUserIds: string[];
}

interface ActionItem {
  student_id: string;
  student_name: string;
  student_level?: string;
  class_consumption: number;
}

/**
 * Get day-of-week name from date
 */
function getDayOfWeek(dateStr: string): string {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const date = new Date(dateStr + 'T00:00:00Z');
  return days[date.getUTCDay()];
}

/**
 * Query leads for pool breakdown
 */
async function getPoolLeadBreakdown(
  supabaseAdmin: any,
  crmName: string,
  pool: string,
  percentage: number
): Promise<{ actionItems: ActionItem[]; totalInPool: number }> {
  let query = supabaseAdmin
    .from('leads_database')
    .select('student_id, student_name, student_level, class_consumption_this_month, last_contact_date')
    .eq('cm_name', crmName)
    .eq('pool_category', pool);

  query = query.order('last_contact_date', { ascending: true, nullsFirst: true });

  const { data: leads, error } = await query;
  if (error || !leads) return { actionItems: [], totalInPool: 0 };

  const totalInPool = leads.length;
  const targetCount = Math.ceil((percentage / 100) * totalInPool);
  const selected = leads.slice(0, targetCount);

  return {
    actionItems: selected.map((l: any) => ({
      student_id: l.student_id,
      student_name: l.student_name || 'Unknown',
      student_level: l.student_level || undefined,
      class_consumption: l.class_consumption_this_month || 0
    })),
    totalInPool
  };
}

/**
 * Build tasks for a single user
 */
async function buildTasksForUser(
  supabaseAdmin: any,
  userId: string,
  planDate: string,
  poolDistributions: PoolDistribution[],
  manualTasks: ManualTask[],
  crmName: string | null
): Promise<any[]> {
  const tasks: any[] = [];
  let taskOrder = 1;

  // 1. Follow-up schedules
  const { data: followUps } = await supabaseAdmin
    .from('follow_up_schedules')
    .select('*, customers(id, name, student_id)')
    .eq('agent_id', userId)
    .eq('scheduled_date', planDate)
    .eq('status', 'pending');

  const existingFollowUpCustomerIds = new Set<string>();
  if (followUps) {
    for (const fu of followUps) {
      const customer = (fu as any).customers;
      if (customer?.id) existingFollowUpCustomerIds.add(customer.id);
      tasks.push({
        task_type: 'follow_up',
        title: `Follow-up: ${customer?.name || 'Customer'}`,
        description: fu.notes || 'Scheduled follow-up call',
        customer_id: fu.customer_id,
        scheduled_time: fu.scheduled_time,
        priority: 0,
        status: 'pending',
        alarm_enabled: true,
        is_locked: true,
        source_type: 'follow_up',
        action_items: customer ? [{ student_id: customer.student_id, student_name: customer.name }] : []
      });
      taskOrder++;
    }
  }

  // 2. Customer follow-ups by day-of-week
  const dayOfWeek = getDayOfWeek(planDate);
  const { data: customers } = await supabaseAdmin
    .from('customers')
    .select('id, name, student_id, follow_up_time')
    .eq('created_by', userId)
    .eq('follow_up_day', dayOfWeek)
    .not('follow_up_day', 'is', null);

  if (customers) {
    for (const c of customers) {
      if (!existingFollowUpCustomerIds.has(c.id)) {
        tasks.push({
          task_type: 'follow_up',
          title: `Follow-up: ${c.name}`,
          description: `Recurring follow-up for ${c.name} (${c.student_id})`,
          customer_id: c.id,
          scheduled_time: c.follow_up_time || null,
          priority: 0,
          status: 'pending',
          alarm_enabled: true,
          is_locked: true,
          source_type: 'follow_up',
          action_items: [{ student_id: c.student_id, student_name: c.name }]
        });
        taskOrder++;
      }
    }
  }

  // 3. IUR tasks — auto-generated from booked slots and open slots
  const { data: iurBookings } = await supabaseAdmin
    .from('iur_bookings')
    .select('id, slot_id, customer_id, week_number, iur_slots(slot_date, slot_time, unit_number), customers(name, student_id)')
    .eq('booked_by', userId);

  const { data: iurSlots } = await supabaseAdmin
    .from('iur_slots')
    .select('id, slot_date, slot_time, unit_number')
    .eq('user_id', userId)
    .eq('slot_date', planDate)
    .order('slot_time');

  const filteredBookings = (iurBookings || []).filter((b: any) => b.iur_slots?.slot_date === planDate);
  const bookedSlotIds = new Set(filteredBookings.map((b: any) => b.slot_id));

  for (const booking of filteredBookings) {
    const slot = (booking as any).iur_slots;
    const customer = (booking as any).customers;
    if (!slot) continue;
    tasks.push({
      task_type: 'follow_up',
      title: `IUR Class: Unit ${slot.unit_number} — ${customer?.name || 'Student'}`,
      description: `IUR session for ${customer?.name || 'Student'} (${customer?.student_id || 'N/A'}) — Week ${booking.week_number}`,
      customer_id: booking.customer_id,
      scheduled_time: slot.slot_time,
      priority: 0,
      status: 'pending',
      alarm_enabled: true,
      is_locked: true,
      source_type: 'iur_booking',
      action_items: customer ? [{ student_id: customer.student_id, student_name: customer.name }] : []
    });
    taskOrder++;
  }

  for (const slot of (iurSlots || [])) {
    if (bookedSlotIds.has(slot.id)) continue;
    tasks.push({
      task_type: 'follow_up',
      title: `IUR Slot: Unit ${slot.unit_number} (Open)`,
      description: `Open IUR slot — no student booked yet`,
      scheduled_time: slot.slot_time,
      priority: taskOrder,
      status: 'pending',
      alarm_enabled: false,
      is_locked: false,
      source_type: 'iur_slot',
      action_items: []
    });
    taskOrder++;
  }

  // 4. Coaching tickets
  const { data: coachingTickets } = await supabaseAdmin
    .from('coaching_tickets')
    .select('id, coaching_points, scheduled_date, created_by, agent_id')
    .eq('agent_id', userId)
    .eq('status', 'pending');

  if (coachingTickets) {
    for (const ct of coachingTickets) {
      if (!ct.scheduled_date || ct.scheduled_date === planDate) {
        tasks.push({
          task_type: 'coaching',
          title: `Coaching Session`,
          description: `Pending coaching session (${Array.isArray(ct.coaching_points) ? ct.coaching_points.length : 0} points)`,
          scheduled_time: null,
          priority: taskOrder,
          status: 'pending',
          alarm_enabled: true,
          is_locked: true,
          source_type: 'coaching',
          action_items: []
        });
        taskOrder++;
      }
    }
  }

  // 4. Assigned tickets
  const { data: tickets } = await supabaseAdmin
    .from('tickets')
    .select('id, subject, priority, created_at')
    .eq('assigned_to', userId)
    .in('status', ['open', 'in_progress']);

  if (tickets) {
    for (const t of tickets) {
      tasks.push({
        task_type: 'ticket',
        title: `Handle Ticket: ${t.subject}`,
        description: `Priority: ${t.priority}`,
        priority: taskOrder,
        status: 'pending',
        alarm_enabled: t.priority === 'urgent' || t.priority === 'high',
        is_locked: true,
        source_type: 'ticket',
        action_items: []
      });
      taskOrder++;
    }
  }

  // 5. Pool-based lead tasks
  if (crmName) {
    for (const dist of poolDistributions) {
      if (dist.percentage > 0) {
        const { actionItems, totalInPool } = await getPoolLeadBreakdown(supabaseAdmin, crmName, dist.pool, dist.percentage);
        const poolLabel = dist.pool;
        
        const studentList = actionItems.length > 0
          ? `\nStudents to contact (${actionItems.length} of ${totalInPool}):\n` +
            actionItems.map(s => `• ${s.student_name} (${s.student_id})`).join('\n')
          : '';

        tasks.push({
          task_type: 'lead_work',
          title: `Work ${poolLabel} Leads (${dist.percentage}%)`,
          description: `Process ${dist.percentage}% of leads from ${poolLabel} — ${actionItems.length} students selected${studentList}`,
          pool_category: dist.pool,
          priority: taskOrder,
          status: 'pending',
          alarm_enabled: false,
          is_locked: false,
          source_type: 'published',
          action_items: actionItems
        });
        taskOrder++;
      }
    }
  }

  // 6. Manual tasks
  for (const m of manualTasks) {
    tasks.push({
      task_type: 'manual',
      title: sanitizeText(m.title).substring(0, 200),
      description: m.description ? sanitizeText(m.description).substring(0, 1000) : '',
      scheduled_time: m.scheduledTime || null,
      priority: taskOrder,
      status: 'pending',
      alarm_enabled: true,
      is_locked: false,
      source_type: 'published',
      action_items: []
    });
    taskOrder++;
  }

  return tasks;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // AUTHENTICATION
    const auth = await authenticateRequest(req);
    if (auth.error) {
      return authErrorResponse(auth.error);
    }

    const authenticatedUserId = auth.user!.id;

    // AUTHORIZATION — must be TL+ or Senior Agent
    const { authorized, role } = await authorizeRole(auth.supabaseClient, authenticatedUserId, PUBLISH_ALLOWED_ROLES);
    if (!authorized) {
      return authErrorResponse('Requires Team Leader or higher role (or Senior Agent) to publish team plans', 403);
    }

    const { planDate, poolDistributions, manualTasks = [], targetUserIds }: PublishRequest = await req.json();

    // INPUT VALIDATION
    const errors: string[] = [];

    if (!planDate || !validators.date(planDate)) {
      errors.push('Invalid planDate');
    }

    if (!poolDistributions || !validators.array(poolDistributions, 10)) {
      errors.push('Pool distributions must be an array with max 10 items');
    } else {
      for (const dist of poolDistributions) {
        if (!validators.enum(dist.pool, VALID_POOL_CATEGORIES)) {
          errors.push(`Invalid pool category: ${dist.pool}`);
        }
        if (!validators.number(dist.percentage, 0, 100)) {
          errors.push('Percentage must be 0-100');
        }
      }
    }

    if (!targetUserIds || !Array.isArray(targetUserIds) || targetUserIds.length === 0) {
      errors.push('targetUserIds must be a non-empty array');
    } else if (targetUserIds.length > 50) {
      errors.push('Cannot publish to more than 50 users at once');
    } else {
      for (const uid of targetUserIds) {
        if (!validators.uuid(uid)) {
          errors.push(`Invalid user ID: ${uid}`);
        }
      }
    }

    if (errors.length > 0) {
      return validationErrorResponse(errors);
    }

    // Verify all target users are in caller's hierarchy
    const { data: hierarchyMembers } = await auth.supabaseClient.rpc('get_hierarchy_members', {
      _user_id: authenticatedUserId
    });

    const hierarchySet = new Set(hierarchyMembers || []);
    const unauthorizedUsers = targetUserIds.filter(uid => !hierarchySet.has(uid));
    if (unauthorizedUsers.length > 0) {
      return authErrorResponse(`Users not in your hierarchy: ${unauthorizedUsers.length} user(s)`, 403);
    }

    // Service role client for data operations
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const supabaseAdmin = createClient(supabaseUrl, supabaseKey);

    // Process each target user
    const results: Array<{ userId: string; crmName: string | null; taskCount: number; success: boolean; error?: string }> = [];

    for (const targetUserId of targetUserIds) {
      try {
        // Resolve CRM name
        const { data: profile } = await supabaseAdmin
          .from('profiles')
          .select('crm_name')
          .eq('user_id', targetUserId)
          .single();

        const crmName = profile?.crm_name || null;

        // Build tasks
        const tasks = await buildTasksForUser(
          supabaseAdmin,
          targetUserId,
          planDate,
          poolDistributions,
          manualTasks,
          crmName
        );

        // Upsert plan
        const { data: existingPlan } = await supabaseAdmin
          .from('daily_game_plans')
          .select('*')
          .eq('user_id', targetUserId)
          .eq('plan_date', planDate)
          .single();

        let planId: string;
        if (existingPlan) {
          const { data: updatedPlan } = await supabaseAdmin
            .from('daily_game_plans')
            .update({
              plan_rules: { poolDistributions, manualTasks },
              generated_tasks: tasks,
              target_user_crm_name: crmName,
              updated_at: new Date().toISOString()
            })
            .eq('id', existingPlan.id)
            .select('*')
            .single();
          planId = existingPlan.id;

          await supabaseAdmin.from('daily_game_plan_history').insert({
            plan_id: planId,
            task_id: null,
            user_id: targetUserId,
            event_type: 'update',
            before_state: existingPlan,
            after_state: updatedPlan || null,
            changed_by: authenticatedUserId,
          });

          await supabaseAdmin
            .from('game_plan_tasks')
            .delete()
            .eq('plan_id', planId);
        } else {
          const { data: newPlan, error: planError } = await supabaseAdmin
            .from('daily_game_plans')
            .insert({
              user_id: targetUserId,
              created_by: authenticatedUserId,
              plan_date: planDate,
              plan_rules: { poolDistributions, manualTasks },
              generated_tasks: tasks,
              target_user_crm_name: crmName,
              status: 'active'
            })
            .select()
            .single();

          if (planError) throw planError;
          planId = newPlan.id;

          await supabaseAdmin.from('daily_game_plan_history').insert({
            plan_id: planId,
            task_id: null,
            user_id: targetUserId,
            event_type: 'create',
            before_state: null,
            after_state: newPlan,
            changed_by: authenticatedUserId,
          });
        }

        // Insert tasks
        if (tasks.length > 0) {
          await supabaseAdmin
            .from('game_plan_tasks')
            .insert(tasks.map(task => ({ ...task, plan_id: planId, user_id: targetUserId })));
        }

        // Insert notification for target user
        try {
          await supabaseAdmin.from('notifications').insert({
            user_id: targetUserId,
            title: 'Daily Plan Published',
            message: `Your daily game plan for ${planDate} has been published with ${tasks.length} tasks.`,
            type: 'plan_published',
            source_type: 'daily_game_plans',
            source_id: planId,
          });
        } catch (notifErr) {
          console.warn('Failed to insert notification for', targetUserId, notifErr);
        }

        results.push({ userId: targetUserId, crmName, taskCount: tasks.length, success: true });
      } catch (err: any) {
        console.error('Error publishing plan for user', targetUserId, ':', err.message);
        results.push({ userId: targetUserId, crmName: null, taskCount: 0, success: false, error: err.message });
      }
    }

    const successCount = results.filter(r => r.success).length;
    console.log('Team plan published:', { publishedBy: authenticatedUserId, planDate, totalUsers: targetUserIds.length, successCount });

    return new Response(
      JSON.stringify({
        success: true,
        message: `Plans published for ${successCount} of ${targetUserIds.length} team members`,
        results
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Publish team plan error:', error);
    const message = error instanceof Error ? error.message : 'Failed to publish team plans';
    return new Response(
      JSON.stringify({ success: false, message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
