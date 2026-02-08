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

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { prompt, targetUserId, targetCrmName } = await req.json();

    if (!prompt) {
      throw new Error("Prompt is required");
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

Return a JSON array of tasks.`;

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

    // Sort by scheduled time
    tasks.sort((a, b) => a.scheduled_time.localeCompare(b.scheduled_time));

    console.log(`Generated ${tasks.length} tasks using ${usedFallback ? 'OpenAI fallback' : 'Lovable AI'}`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        tasks,
        targetUserId,
        targetCrmName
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
