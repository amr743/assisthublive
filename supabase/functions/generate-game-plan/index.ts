import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";
import { authenticateRequest, authErrorResponse, authorizeRole, MANAGEMENT_ROLES } from "../_shared/auth.ts";
import { validators, validationErrorResponse, sanitizeText, VALID_POOL_CATEGORIES } from "../_shared/validation.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

interface PoolDistribution {
  pool: string;
  percentage: number;
}

interface ManualTask {
  title: string;
  description?: string;
  scheduledTime?: string;
  priority?: number;
}

interface GamePlanRequest {
  userId: string;
  planDate: string;
  poolDistributions: PoolDistribution[];
  manualTasks?: ManualTask[];
  targetCrmName?: string;
}

interface ActionItem {
  student_id: string;
  student_name: string;
  student_level?: string;
  class_consumption: number;
}

/**
 * Validate and sanitize a manual task
 */
function validateManualTask(task: unknown, index: number): { valid: boolean; data?: ManualTask; errors: string[] } {
  const errors: string[] = [];
  
  if (!validators.object(task)) {
    return { valid: false, errors: [`Task ${index} must be an object`] };
  }
  
  const obj = task as Record<string, unknown>;
  
  if (!validators.text(obj.title, 1, 200)) {
    errors.push(`Task ${index}: title must be 1-200 characters`);
  }
  
  if (obj.description !== undefined && !validators.optionalText(obj.description, 1000)) {
    errors.push(`Task ${index}: description must be under 1000 characters`);
  }
  
  if (obj.scheduledTime !== undefined && typeof obj.scheduledTime === 'string' && !validators.time(obj.scheduledTime)) {
    errors.push(`Task ${index}: scheduledTime must be valid time format (HH:MM)`);
  }
  
  if (obj.priority !== undefined && !validators.number(obj.priority, 1, 100)) {
    errors.push(`Task ${index}: priority must be a number between 1 and 100`);
  }
  
  if (errors.length > 0) {
    return { valid: false, errors };
  }
  
  return {
    valid: true,
    errors: [],
    data: {
      title: sanitizeText(String(obj.title)).substring(0, 200),
      description: obj.description ? sanitizeText(String(obj.description)).substring(0, 1000) : undefined,
      scheduledTime: obj.scheduledTime ? String(obj.scheduledTime) : undefined,
      priority: obj.priority ? Number(obj.priority) : undefined
    }
  };
}

/**
 * Get the day-of-week name from a date string (e.g., "Monday")
 */
function getDayOfWeek(dateStr: string): string {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const date = new Date(dateStr + 'T00:00:00Z');
  return days[date.getUTCDay()];
}

/**
 * Resolve a user's CRM name from profiles
 */
async function resolveCrmName(supabaseAdmin: any, userId: string, providedCrmName?: string): Promise<string | null> {
  if (providedCrmName) return providedCrmName;
  
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('crm_name')
    .eq('user_id', userId)
    .single();
  
  return profile?.crm_name || null;
}

/**
 * Query leads_database for pool-based student breakdown
 */
async function getPoolLeadBreakdown(
  supabaseAdmin: any,
  crmName: string,
  pool: string,
  percentage: number
): Promise<{ actionItems: ActionItem[]; totalInPool: number }> {
  // Build filter based on pool category
  let query = supabaseAdmin
    .from('leads_database')
    .select('student_id, student_name, student_level, class_consumption_this_month, last_contact_date')
    .eq('cm_name', crmName);

  if (pool === '0') {
    query = query.eq('class_consumption_this_month', 0);
  } else if (pool === '1-7') {
    query = query.gte('class_consumption_this_month', 1).lte('class_consumption_this_month', 7);
  } else if (pool === '8+') {
    query = query.gte('class_consumption_this_month', 8);
  }

  // Order by least recently contacted first
  query = query.order('last_contact_date', { ascending: true, nullsFirst: true });

  const { data: leads, error } = await query;

  if (error || !leads) {
    console.error('Error querying leads_database for pool', pool, ':', error?.message);
    return { actionItems: [], totalInPool: 0 };
  }

  const totalInPool = leads.length;
  const targetCount = Math.ceil((percentage / 100) * totalInPool);
  const selected = leads.slice(0, targetCount);

  const actionItems: ActionItem[] = selected.map((lead: any) => ({
    student_id: lead.student_id,
    student_name: lead.student_name || 'Unknown',
    student_level: lead.student_level || undefined,
    class_consumption: lead.class_consumption_this_month || 0
  }));

  return { actionItems, totalInPool };
}

/**
 * Get customer follow-ups due on the plan date
 */
async function getCustomerFollowUps(
  supabaseAdmin: any,
  userId: string,
  planDate: string,
  existingFollowUpCustomerIds: Set<string>
): Promise<any[]> {
  const dayOfWeek = getDayOfWeek(planDate);
  
  const { data: customers } = await supabaseAdmin
    .from('customers')
    .select('id, name, student_id, follow_up_time')
    .eq('created_by', userId)
    .eq('follow_up_day', dayOfWeek)
    .not('follow_up_day', 'is', null);

  if (!customers || customers.length === 0) return [];

  // Deduplicate: skip if already in follow_up_schedules
  return customers.filter((c: any) => !existingFollowUpCustomerIds.has(c.id));
}

/**
 * Get IUR bookings for a user on a specific date
 */
async function getIURBookings(supabaseAdmin: any, userId: string, planDate: string): Promise<any[]> {
  const { data: bookings } = await supabaseAdmin
    .from('iur_bookings')
    .select('id, slot_id, customer_id, week_number, iur_slots(slot_date, slot_time, unit_number), customers(name, student_id)')
    .eq('booked_by', userId);

  if (!bookings) return [];

  // Filter bookings where the slot_date matches the plan date
  return bookings.filter((b: any) => b.iur_slots?.slot_date === planDate);
}

/**
 * Get IUR slots (without bookings) for a user on a specific date — for auto-generating tasks
 */
async function getIURSlots(supabaseAdmin: any, userId: string, planDate: string): Promise<any[]> {
  const { data: slots } = await supabaseAdmin
    .from('iur_slots')
    .select('id, slot_date, slot_time, unit_number')
    .eq('user_id', userId)
    .eq('slot_date', planDate)
    .order('slot_time');

  return slots || [];
}

/**
 * Get pending coaching tickets for a user on the plan date
 */
async function getCoachingTickets(supabaseAdmin: any, userId: string, planDate: string): Promise<any[]> {
  const { data: tickets } = await supabaseAdmin
    .from('coaching_tickets')
    .select('id, coaching_points, scheduled_date, created_by, agent_id')
    .eq('agent_id', userId)
    .eq('status', 'pending');

  if (!tickets) return [];

  // Filter: scheduled_date = planDate OR scheduled_date IS NULL
  return tickets.filter((t: any) => !t.scheduled_date || t.scheduled_date === planDate);
}

/**
 * Get open tickets assigned to a user
 */
async function getAssignedTickets(supabaseAdmin: any, userId: string): Promise<any[]> {
  const { data: tickets } = await supabaseAdmin
    .from('tickets')
    .select('id, subject, priority, created_at')
    .eq('assigned_to', userId)
    .in('status', ['open', 'in_progress']);

  return tickets || [];
}

/**
 * Build all tasks for a game plan
 */
async function buildGamePlanTasks(
  supabaseAdmin: any,
  userId: string,
  planDate: string,
  poolDistributions: PoolDistribution[],
  validatedManualTasks: ManualTask[],
  crmName: string | null
): Promise<any[]> {
  const tasks: any[] = [];
  let taskOrder = 1;

  // 1. Follow-up tasks from follow_up_schedules (existing behavior)
  const { data: followUps } = await supabaseAdmin
    .from('follow_up_schedules')
    .select('*, customers(id, name, student_id)')
    .eq('agent_id', userId)
    .eq('scheduled_date', planDate)
    .eq('status', 'pending');

  const existingFollowUpCustomerIds = new Set<string>();
  if (followUps) {
    for (const followUp of followUps) {
      const customer = (followUp as any).customers;
      if (customer?.id) existingFollowUpCustomerIds.add(customer.id);
      
      tasks.push({
        task_type: 'follow_up',
        title: `Follow-up: ${customer?.name || 'Customer'}`,
        description: followUp.notes || 'Scheduled follow-up call',
        customer_id: followUp.customer_id,
        scheduled_time: followUp.scheduled_time,
        priority: 0, // Highest priority
        status: 'pending',
        alarm_enabled: true,
        is_locked: true,
        source_type: 'follow_up',
        action_items: customer ? [{ student_id: customer.student_id, student_name: customer.name }] : []
      });
      taskOrder++;
    }
  }

  // 2. Customer follow-ups based on follow_up_day matching plan date
  const customerFollowUps = await getCustomerFollowUps(supabaseAdmin, userId, planDate, existingFollowUpCustomerIds);
  for (const customer of customerFollowUps) {
    tasks.push({
      task_type: 'follow_up',
      title: `Follow-up: ${customer.name}`,
      description: `Recurring follow-up for ${customer.name} (${customer.student_id})`,
      customer_id: customer.id,
      scheduled_time: customer.follow_up_time || null,
      priority: 0,
      status: 'pending',
      alarm_enabled: true,
      is_locked: true,
      source_type: 'follow_up',
      action_items: [{ student_id: customer.student_id, student_name: customer.name }]
    });
    taskOrder++;
  }

  // 3. IUR tasks — auto-generated from booked slots
  const iurBookings = await getIURBookings(supabaseAdmin, userId, planDate);
  const iurSlots = await getIURSlots(supabaseAdmin, userId, planDate);
  
  // Create a set of slot IDs that have bookings
  const bookedSlotIds = new Set(iurBookings.map((b: any) => b.slot_id));
  
  // For booked slots: create tasks with student details
  for (const booking of iurBookings) {
    const slot = booking.iur_slots;
    const customer = booking.customers;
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
  
  // For unbooked slots: create placeholder tasks
  for (const slot of iurSlots) {
    if (bookedSlotIds.has(slot.id)) continue; // already handled above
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
  const coachingTickets = await getCoachingTickets(supabaseAdmin, userId, planDate);
  for (const ticket of coachingTickets) {
    tasks.push({
      task_type: 'coaching',
      title: `Coaching Session`,
      description: `Pending coaching session (${Array.isArray(ticket.coaching_points) ? ticket.coaching_points.length : 0} points to cover)`,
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

  // 4. Assigned tickets (using assigned_to instead of submitted_by)
  const assignedTickets = await getAssignedTickets(supabaseAdmin, userId);
  for (const ticket of assignedTickets) {
    tasks.push({
      task_type: 'ticket',
      title: `Handle Ticket: ${ticket.subject}`,
      description: `Priority: ${ticket.priority}`,
      priority: taskOrder,
      status: 'pending',
      alarm_enabled: ticket.priority === 'urgent' || ticket.priority === 'high',
      is_locked: true,
      source_type: 'ticket',
      action_items: []
    });
    taskOrder++;
  }

  // 5. Pool-based lead tasks with student breakdown
  if (crmName) {
    for (const dist of poolDistributions) {
      if (dist.percentage > 0) {
        const { actionItems, totalInPool } = await getPoolLeadBreakdown(supabaseAdmin, crmName, dist.pool, dist.percentage);
        
        const poolLabel = dist.pool === '0' ? 'Zero Pool' : 
                         dist.pool === '1-7' ? 'Pool 1-7' : 
                         dist.pool === '8+' ? 'Pool 8+' : `Pool ${dist.pool}`;
        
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
          source_type: 'pool_distribution',
          action_items: actionItems
        });
        taskOrder++;
      }
    }
  } else {
    // Fallback: pool tasks without lead breakdown (no CRM name)
    for (const dist of poolDistributions) {
      if (dist.percentage > 0) {
        const poolLabel = dist.pool === '0' ? 'Zero Pool' : 
                         dist.pool === '1-7' ? 'Pool 1-7' : 
                         dist.pool === '8+' ? 'Pool 8+' : `Pool ${dist.pool}`;
        
        tasks.push({
          task_type: 'lead_work',
          title: `Work ${poolLabel} Leads (${dist.percentage}%)`,
          description: `Process ${dist.percentage}% of leads from ${poolLabel}`,
          pool_category: dist.pool,
          priority: taskOrder,
          status: 'pending',
          alarm_enabled: false,
          is_locked: false,
          source_type: 'pool_distribution',
          action_items: []
        });
        taskOrder++;
      }
    }
  }

  // 6. Manual tasks (already sanitized)
  for (const manual of validatedManualTasks) {
    tasks.push({
      task_type: 'manual',
      title: manual.title,
      description: manual.description || '',
      scheduled_time: manual.scheduledTime,
      priority: manual.priority || taskOrder,
      status: 'pending',
      alarm_enabled: true,
      is_locked: false,
      source_type: 'manual',
      action_items: []
    });
    taskOrder++;
  }

  return tasks;
}

/**
 * Create or update a daily game plan and its tasks
 */
async function upsertGamePlan(
  supabaseAdmin: any,
  userId: string,
  createdBy: string,
  planDate: string,
  poolDistributions: PoolDistribution[],
  manualTasks: ManualTask[],
  tasks: any[],
  crmName: string | null,
  isAIGenerated: boolean = false
): Promise<string> {
  const { data: existingPlan } = await supabaseAdmin
    .from('daily_game_plans')
    .select('id')
    .eq('user_id', userId)
    .eq('plan_date', planDate)
    .single();

  let planId: string;

  if (existingPlan) {
    await supabaseAdmin
      .from('daily_game_plans')
      .update({
        plan_rules: { poolDistributions, manualTasks },
        generated_tasks: tasks,
        target_user_crm_name: crmName,
        updated_at: new Date().toISOString()
      })
      .eq('id', existingPlan.id);
    
    planId = existingPlan.id;

    // Delete old tasks
    await supabaseAdmin
      .from('game_plan_tasks')
      .delete()
      .eq('plan_id', planId);
  } else {
    const { data: newPlan, error: planError } = await supabaseAdmin
      .from('daily_game_plans')
      .insert({
        user_id: userId,
        created_by: createdBy,
        plan_date: planDate,
        plan_rules: { poolDistributions, manualTasks },
        generated_tasks: tasks,
        target_user_crm_name: crmName,
        ai_generated: isAIGenerated,
        status: 'active'
      })
      .select()
      .single();

    if (planError) throw planError;
    planId = newPlan.id;
  }

  // Insert tasks
  const tasksToInsert = tasks.map(task => ({
    ...task,
    plan_id: planId,
    user_id: userId
  }));

  if (tasksToInsert.length > 0) {
    await supabaseAdmin
      .from('game_plan_tasks')
      .insert(tasksToInsert);
  }

  return planId;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // AUTHENTICATION CHECK
    const auth = await authenticateRequest(req);
    if (auth.error) {
      return authErrorResponse(auth.error);
    }

    const { userId, planDate, poolDistributions, manualTasks = [], targetCrmName }: GamePlanRequest = await req.json();

    // INPUT VALIDATION
    const errors: string[] = [];

    if (!userId || !validators.uuid(userId)) {
      errors.push('Invalid userId format (must be UUID)');
    }

    if (!planDate || !validators.date(planDate)) {
      errors.push('Invalid planDate format (must be valid date)');
    }

    if (!poolDistributions || !validators.array(poolDistributions, 10)) {
      errors.push('Pool distributions must be an array with max 10 items');
    } else {
      for (const dist of poolDistributions) {
        if (!validators.enum(dist.pool, VALID_POOL_CATEGORIES)) {
          errors.push(`Invalid pool category: ${dist.pool}. Must be one of: ${VALID_POOL_CATEGORIES.join(', ')}`);
        }
        if (!validators.number(dist.percentage, 0, 100)) {
          errors.push('Percentage must be a number between 0 and 100');
        }
      }
    }

    // Validate manual tasks
    const validatedManualTasks: ManualTask[] = [];
    if (manualTasks) {
      if (!validators.array(manualTasks, 20)) {
        errors.push('Manual tasks limited to 20 items');
      } else {
        for (let i = 0; i < manualTasks.length; i++) {
          const taskValidation = validateManualTask(manualTasks[i], i + 1);
          if (!taskValidation.valid) {
            errors.push(...taskValidation.errors);
          } else if (taskValidation.data) {
            validatedManualTasks.push(taskValidation.data);
          }
        }
      }
    }

    if (errors.length > 0) {
      return validationErrorResponse(errors);
    }

    // AUTHORIZATION CHECK
    const authenticatedUserId = auth.user!.id;
    
    if (userId !== authenticatedUserId) {
      const { authorized, role } = await authorizeRole(auth.supabaseClient, authenticatedUserId, MANAGEMENT_ROLES);
      if (!authorized) {
        return authErrorResponse('Cannot create game plans for other users without management role', 403);
      }
      
      const { data: hierarchyCheck } = await auth.supabaseClient.rpc('get_hierarchy_members', {
        _user_id: authenticatedUserId
      });
      
      if (!hierarchyCheck || !hierarchyCheck.includes(userId)) {
        return authErrorResponse('User not in your management hierarchy', 403);
      }
      
      console.log('Manager', authenticatedUserId, 'creating game plan for', userId, 'role:', role);
    }

    // Use service role for data operations
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const supabaseAdmin = createClient(supabaseUrl, supabaseKey);

    // Resolve CRM name for pool-based lead breakdown
    const crmName = await resolveCrmName(supabaseAdmin, userId, targetCrmName);

    // Build all tasks
    const tasks = await buildGamePlanTasks(
      supabaseAdmin,
      userId,
      planDate,
      poolDistributions,
      validatedManualTasks,
      crmName
    );

    // Create or update the game plan
    const planId = await upsertGamePlan(
      supabaseAdmin,
      userId,
      authenticatedUserId,
      planDate,
      poolDistributions,
      manualTasks,
      tasks,
      crmName
    );

    console.log('Game plan generated:', { userId, planDate, taskCount: tasks.length, createdBy: authenticatedUserId, crmName });

    // Insert notification if plan was created for another user
    if (userId !== authenticatedUserId) {
      try {
        await supabaseAdmin.from('notifications').insert({
          user_id: userId,
          title: 'Game Plan Generated',
          message: `A game plan with ${tasks.length} tasks has been created for ${planDate}.`,
          type: 'plan_published',
          source_type: 'daily_game_plans',
          source_id: planId,
        });
      } catch (notifErr) {
        console.warn('Failed to insert notification:', notifErr);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        planId,
        tasks,
        message: 'Game plan generated successfully'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Generate game plan error:', error);
    const message = error instanceof Error ? error.message : 'Failed to generate game plan';
    return new Response(
      JSON.stringify({ success: false, message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
