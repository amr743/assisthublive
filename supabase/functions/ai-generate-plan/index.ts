import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";
import { callAIWithFallback, parseAIResponse } from "../_shared/ai-fallback.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface GeneratedTask {
  title: string;
  description: string;
  task_type: string;
  scheduled_time: string;
  estimated_duration_minutes: number;
  priority: number;
}

interface IURSlot {
  id: string;
  slot_time: string;
  slot_date: string;
  unit_number: number;
}

/**
 * Fetch IUR slots for a user on a given date and build blocked time windows
 */
async function fetchBlockedIURWindows(
  targetUserId: string,
  planDate: string
): Promise<{ blockedTimes: string[]; blockedPromptText: string }> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!supabaseUrl || !serviceKey) {
    console.warn("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY — skipping IUR check");
    return { blockedTimes: [], blockedPromptText: "" };
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Fetch IUR slots for the target user on the plan date
  const { data: slots, error: slotsError } = await supabase
    .from("iur_slots")
    .select("id, slot_time, slot_date, unit_number")
    .eq("user_id", targetUserId)
    .eq("slot_date", planDate);

  if (slotsError) {
    console.error("Error fetching IUR slots:", slotsError.message);
    return { blockedTimes: [], blockedPromptText: "" };
  }

  if (!slots || slots.length === 0) {
    return { blockedTimes: [], blockedPromptText: "" };
  }

  // Fetch bookings for these slots to include student names
  const slotIds = slots.map((s: IURSlot) => s.id);
  const { data: bookings } = await supabase
    .from("iur_bookings")
    .select("slot_id, customers(name)")
    .in("slot_id", slotIds);

  const bookingMap = new Map<string, string>();
  if (bookings) {
    for (const b of bookings) {
      const customerName = (b.customers as any)?.name;
      if (customerName) bookingMap.set(b.slot_id, customerName);
    }
  }

  // Build blocked time entries (HH:MM format) with 30-min default duration
  const blockedTimes: string[] = [];
  const blockedDescriptions: string[] = [];

  for (const slot of slots as IURSlot[]) {
    const time = slot.slot_time?.substring(0, 5); // "HH:MM"
    if (!time) continue;

    blockedTimes.push(time);

    const studentName = bookingMap.get(slot.id);
    const label = studentName
      ? `${time} (IUR Unit ${slot.unit_number} — ${studentName})`
      : `${time} (IUR Unit ${slot.unit_number} — Open Slot)`;
    blockedDescriptions.push(label);
  }

  const blockedPromptText = blockedDescriptions.length > 0
    ? `\n\nIMPORTANT: The following time slots are BLOCKED for IUR (Intensive Unit Review) sessions. Do NOT schedule any tasks during these times:\n${blockedDescriptions.join("\n")}\nEach IUR session lasts 30 minutes. Avoid scheduling anything that overlaps with these windows.`
    : "";

  console.log(`Found ${blockedTimes.length} blocked IUR slots for user ${targetUserId} on ${planDate}`);

  return { blockedTimes, blockedPromptText };
}

/**
 * Check if a task's scheduled_time overlaps with any blocked IUR window (30-min duration)
 */
function isTimeBlocked(taskTime: string, blockedTimes: string[]): boolean {
  if (!taskTime || blockedTimes.length === 0) return false;

  const [taskH, taskM] = taskTime.split(":").map(Number);
  if (isNaN(taskH) || isNaN(taskM)) return false;
  const taskMinutes = taskH * 60 + taskM;

  for (const blocked of blockedTimes) {
    const [bH, bM] = blocked.split(":").map(Number);
    if (isNaN(bH) || isNaN(bM)) continue;
    const blockStart = bH * 60 + bM;
    const blockEnd = blockStart + 30; // 30-min IUR duration

    // Task overlaps if it starts during the blocked window
    if (taskMinutes >= blockStart && taskMinutes < blockEnd) {
      return true;
    }
  }

  return false;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { prompt, targetUserId, targetCrmName, planDate } = await req.json();

    if (!prompt) {
      throw new Error("Prompt is required");
    }

    // Determine the plan date (default to today)
    const effectiveDate = planDate || new Date().toISOString().split("T")[0];
    const effectiveUserId = targetUserId || null;

    // Fetch blocked IUR windows if we have a target user
    let blockedTimes: string[] = [];
    let blockedPromptText = "";

    if (effectiveUserId) {
      const iurResult = await fetchBlockedIURWindows(effectiveUserId, effectiveDate);
      blockedTimes = iurResult.blockedTimes;
      blockedPromptText = iurResult.blockedPromptText;
    }

    const systemPrompt = `You are a daily work plan generator for a call center. Parse the user's natural language description into structured tasks.

Each task should have:
- title: Short, action-oriented title (max 50 chars)
- description: Brief description if needed
- task_type: One of "lead_work", "follow_up", "ticket", "coaching", "monitoring", "learning_report", "meeting", "break", "manual"
- scheduled_time: Time in HH:MM format (24hr). Spread tasks throughout the workday (08:00-18:00)
- estimated_duration_minutes: Reasonable duration (15-120 min)
- priority: 1-5 (1 highest)

Guidelines:
- "leads" or "pool" -> task_type: "lead_work"
- "follow-up" or "callback" -> task_type: "follow_up"
- "ticket" or "case" -> task_type: "ticket"
- "coaching" or "training" or "coach" -> task_type: "coaching"
- "monitor" or "listening" or "call review" -> task_type: "monitoring"
- "learning report" or "report" or "documentation" -> task_type: "learning_report"
- "meeting" or "huddle" or "standup" or "sync" -> task_type: "meeting"
- "break" or "lunch" or "rest" -> task_type: "break"
- Everything else -> task_type: "manual"

For quantity mentions (e.g., "20 leads"), create ONE task with quantity in title.
Break time mentions should be reflected in task scheduling gaps.

Return a JSON array of tasks.${blockedPromptText}`;

    const userPrompt = `Parse this plan description into structured tasks:\n\n"${prompt}"`;

    const { response, usedFallback } = await callAIWithFallback({
      model: "google/gemini-3-flash-preview",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      temperature: 0.3,
      tools: [
        {
          type: "function",
          function: {
            name: "create_daily_tasks",
            description: "Create structured tasks from a natural language plan description",
            parameters: {
              type: "object",
              properties: {
                tasks: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      title: { type: "string", maxLength: 50 },
                      description: { type: "string" },
                      task_type: { 
                        type: "string", 
                        enum: ["lead_work", "follow_up", "ticket", "coaching", "monitoring", "learning_report", "meeting", "break", "manual"] 
                      },
                      scheduled_time: { 
                        type: "string", 
                        pattern: "^[0-2][0-9]:[0-5][0-9]$" 
                      },
                      estimated_duration_minutes: { type: "integer", minimum: 5, maximum: 480 },
                      priority: { type: "integer", minimum: 1, maximum: 5 }
                    },
                    required: ["title", "task_type", "scheduled_time", "estimated_duration_minutes", "priority"]
                  }
                }
              },
              required: ["tasks"]
            }
          }
        }
      ],
      tool_choice: { type: "function", function: { name: "create_daily_tasks" } }
    });

    const data = await parseAIResponse(response);
    
    let tasks: GeneratedTask[] = [];
    
    // Extract tasks from tool call response
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall?.function?.arguments) {
      const parsed = JSON.parse(toolCall.function.arguments);
      tasks = parsed.tasks || [];
    }

    // Validate and clean tasks
    tasks = tasks.map((task, index) => ({
      title: task.title?.slice(0, 50) || `Task ${index + 1}`,
      description: task.description || "",
      task_type: ["lead_work", "follow_up", "ticket", "coaching", "monitoring", "learning_report", "meeting", "break", "manual"].includes(task.task_type) 
        ? task.task_type 
        : "manual",
      scheduled_time: /^[0-2][0-9]:[0-5][0-9]$/.test(task.scheduled_time) 
        ? task.scheduled_time 
        : `${8 + index}:00`.padStart(5, "0"),
      estimated_duration_minutes: Math.min(Math.max(task.estimated_duration_minutes || 30, 5), 480),
      priority: Math.min(Math.max(task.priority || index + 1, 1), 5)
    }));

    // Post-filter: remove any tasks that overlap with blocked IUR windows
    if (blockedTimes.length > 0) {
      const beforeCount = tasks.length;
      tasks = tasks.filter(task => !isTimeBlocked(task.scheduled_time, blockedTimes));
      const removed = beforeCount - tasks.length;
      if (removed > 0) {
        console.log(`Post-filter removed ${removed} tasks that overlapped with IUR slots`);
      }
    }

    // Sort by scheduled time
    tasks.sort((a, b) => a.scheduled_time.localeCompare(b.scheduled_time));

    console.log(`Generated ${tasks.length} tasks using ${usedFallback ? 'OpenAI fallback' : 'Lovable AI'}`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        tasks,
        targetUserId,
        targetCrmName,
        blockedSlots: blockedTimes.length
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in ai-generate-plan:", error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : "Unknown error" 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  }
});
