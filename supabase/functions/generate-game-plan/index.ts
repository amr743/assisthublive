import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { userId, planDate, poolDistributions, manualTasks = [] }: GamePlanRequest = await req.json();

    if (!userId || !planDate || !poolDistributions) {
      return new Response(
        JSON.stringify({ success: false, message: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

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

    // Add manual tasks
    for (const manual of manualTasks) {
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
          created_by: userId, // Will be overwritten by auth context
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

    console.log('Game plan generated:', { userId, planDate, taskCount: tasks.length });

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
