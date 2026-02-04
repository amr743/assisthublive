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

    const { userId, planDate, poolDistributions, manualTasks = [] }: GamePlanRequest = await req.json();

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

    // Validate manual tasks with enhanced validation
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
    
    // If creating plan for self, allow
    // If creating plan for others, require management role
    if (userId !== authenticatedUserId) {
      const { authorized, role } = await authorizeRole(auth.supabaseClient, authenticatedUserId, MANAGEMENT_ROLES);
      if (!authorized) {
        return authErrorResponse('Cannot create game plans for other users without management role', 403);
      }
      
      // Verify target user is in caller's hierarchy
      const { data: hierarchyCheck } = await auth.supabaseClient.rpc('get_hierarchy_members', {
        _user_id: authenticatedUserId
      });
      
      if (!hierarchyCheck || !hierarchyCheck.includes(userId)) {
        return authErrorResponse('User not in your management hierarchy', 403);
      }
      
      console.log('Manager', authenticatedUserId, 'creating game plan for', userId, 'role:', role);
    }

    // Now use service role for data operations (after authorization)
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const supabaseAdmin = createClient(supabaseUrl, supabaseKey);

    // Get existing follow-up schedules for this user on this date
    const { data: followUps } = await supabaseAdmin
      .from('follow_up_schedules')
      .select('*, customers(name, student_id)')
      .eq('agent_id', userId)
      .eq('scheduled_date', planDate)
      .eq('status', 'pending');

    // Get pending tickets for this user
    const { data: tickets } = await supabaseAdmin
      .from('tickets')
      .select('id, subject, priority, created_at')
      .eq('submitted_by', userId)
      .in('status', ['open', 'in_progress']);

    // Build tasks array
    const tasks: any[] = [];
    let taskOrder = 1;

    // Add follow-up tasks
    if (followUps) {
      for (const followUp of followUps) {
        tasks.push({
          task_type: 'follow_up',
          title: `Follow-up: ${(followUp as any).customers?.name || 'Customer'}`,
          description: followUp.notes || 'Scheduled follow-up call',
          customer_id: followUp.customer_id,
          scheduled_time: followUp.scheduled_time,
          priority: taskOrder,
          status: 'pending',
          alarm_enabled: true
        });
        taskOrder++;
      }
    }

    // Add lead work tasks based on pool distributions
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
          alarm_enabled: false
        });
        taskOrder++;
      }
    }

    // Add ticket tasks
    if (tickets) {
      for (const ticket of tickets) {
        tasks.push({
          task_type: 'ticket',
          title: `Handle Ticket: ${ticket.subject}`,
          description: `Priority: ${ticket.priority}`,
          priority: taskOrder,
          status: 'pending',
          alarm_enabled: ticket.priority === 'urgent' || ticket.priority === 'high'
        });
        taskOrder++;
      }
    }

    // Add validated manual tasks (already sanitized)
    for (const manual of validatedManualTasks) {
      tasks.push({
        task_type: 'manual',
        title: manual.title,
        description: manual.description || '',
        scheduled_time: manual.scheduledTime,
        priority: manual.priority || taskOrder,
        status: 'pending',
        alarm_enabled: true
      });
      taskOrder++;
    }

    // Create or update the game plan
    const { data: existingPlan } = await supabaseAdmin
      .from('daily_game_plans')
      .select('id')
      .eq('user_id', userId)
      .eq('plan_date', planDate)
      .single();

    let planId: string;

    if (existingPlan) {
      // Update existing plan
      await supabaseAdmin
        .from('daily_game_plans')
        .update({
          plan_rules: { poolDistributions, manualTasks },
          generated_tasks: tasks,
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
      // Create new plan
      const { data: newPlan, error: planError } = await supabaseAdmin
        .from('daily_game_plans')
        .insert({
          user_id: userId,
          created_by: authenticatedUserId,
          plan_date: planDate,
          plan_rules: { poolDistributions, manualTasks },
          generated_tasks: tasks,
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

    console.log('Game plan generated:', { userId, planDate, taskCount: tasks.length, createdBy: authenticatedUserId });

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