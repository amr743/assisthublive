import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const ALL_TASK_TYPES = [
  { value: 'lead_work', label: 'Sourcing' },
  { value: 'follow_up', label: 'Candidate Follow-Up' },
  { value: 'ticket', label: 'CRC Work' },
  { value: 'coaching', label: 'Coaching' },
  { value: 'monitoring', label: 'Interview Review' },
  { value: 'learning_report', label: 'Playbook Learning' },
  { value: 'meeting', label: 'Meeting' },
  { value: 'break', label: 'Break' },
  { value: 'manual', label: 'Other / Manual' },
];

interface TaskEntry {
  title: string;
  task_type: string;
  scheduled_time: string;
  estimated_duration_minutes: number;
}

interface QuickPlanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetUser: { userId: string; name: string; crmName: string } | null;
  onPlanCreated: () => void;
}

export function QuickPlanDialog({ open, onOpenChange, targetUser, onPlanCreated }: QuickPlanDialogProps) {
  const [tasks, setTasks] = useState<TaskEntry[]>([
    { title: '', task_type: 'lead_work', scheduled_time: '09:00', estimated_duration_minutes: 30 },
  ]);
  const [isSaving, setIsSaving] = useState(false);

  const addTask = () => {
    const lastTask = tasks[tasks.length - 1];
    // Auto-increment time by the last task's duration
    const [h, m] = (lastTask?.scheduled_time || '09:00').split(':').map(Number);
    const nextMinutes = h * 60 + m + (lastTask?.estimated_duration_minutes || 30);
    const nextH = Math.floor(nextMinutes / 60) % 24;
    const nextM = nextMinutes % 60;
    const nextTime = `${String(nextH).padStart(2, '0')}:${String(nextM).padStart(2, '0')}`;

    setTasks(prev => [...prev, {
      title: '',
      task_type: 'manual',
      scheduled_time: nextTime,
      estimated_duration_minutes: 30,
    }]);
  };

  const removeTask = (idx: number) => {
    setTasks(prev => prev.filter((_, i) => i !== idx));
  };

  const updateTask = (idx: number, field: keyof TaskEntry, value: string | number) => {
    setTasks(prev => prev.map((t, i) => i === idx ? { ...t, [field]: value } : t));
  };

  const handleSave = async () => {
    if (!targetUser) return;

    const validTasks = tasks.filter(t => t.title.trim());
    if (validTasks.length === 0) {
      toast.error('Add at least one task with a title');
      return;
    }

    setIsSaving(true);
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) throw new Error('Not authenticated');

      const today = new Date().toISOString().split('T')[0];

      // Find or create plan
      const { data: existingPlan } = await supabase
        .from('daily_game_plans')
        .select('id')
        .eq('user_id', targetUser.userId)
        .eq('plan_date', today)
        .maybeSingle();

      let planId: string;

      if (existingPlan) {
        planId = existingPlan.id;
      } else {
        const { data: newPlan, error: planError } = await supabase
          .from('daily_game_plans')
          .insert({
            user_id: targetUser.userId,
            created_by: authUser.id,
            plan_date: today,
            ai_generated: false,
            target_user_crm_name: targetUser.crmName || null,
            plan_rules: { poolDistributions: [] },
            status: 'active',
          })
          .select()
          .single();

        if (planError) throw planError;
        planId = newPlan.id;
      }

      const tasksToInsert = validTasks.map((task, idx) => ({
        plan_id: planId,
        user_id: targetUser.userId,
        title: task.title.trim(),
        description: '',
        task_type: task.task_type,
        scheduled_time: task.scheduled_time,
        estimated_duration_minutes: task.estimated_duration_minutes,
        priority: idx + 1,
        status: 'pending',
        alarm_enabled: true,
        source_type: 'published',
      }));

      const { error: tasksError } = await supabase
        .from('game_plan_tasks')
        .insert(tasksToInsert);

      if (tasksError) throw tasksError;

      toast.success(`Plan created for ${targetUser.name} with ${validTasks.length} task(s)`);
      onOpenChange(false);
      setTasks([{ title: '', task_type: 'lead_work', scheduled_time: '09:00', estimated_duration_minutes: 30 }]);
      onPlanCreated();
    } catch (error: any) {
      console.error('Error creating plan:', error);
      toast.error(error.message || 'Failed to create plan');
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenChange = (val: boolean) => {
    if (!val) {
      setTasks([{ title: '', task_type: 'lead_work', scheduled_time: '09:00', estimated_duration_minutes: 30 }]);
    }
    onOpenChange(val);
  };

  if (!targetUser) return null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create Plan for {targetUser.name}</DialogTitle>
          <DialogDescription>
            {targetUser.crmName && <Badge variant="outline" className="mr-2">{targetUser.crmName}</Badge>}
            Add tasks manually. They will appear in the agent's daily workflow immediately.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          {tasks.map((task, idx) => (
            <div key={idx} className="flex items-start gap-2 p-3 border rounded-lg bg-muted/30">
              <div className="flex-1 space-y-2">
                <Input
                  placeholder="Task title"
                  value={task.title}
                  onChange={(e) => updateTask(idx, 'title', e.target.value)}
                />
                <div className="grid grid-cols-3 gap-2">
                  <Select value={task.task_type} onValueChange={(v) => updateTask(idx, 'task_type', v)}>
                    <SelectTrigger className="text-xs h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ALL_TASK_TYPES.map(tt => (
                        <SelectItem key={tt.value} value={tt.value} className="text-xs">{tt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div>
                    <Input
                      type="time"
                      value={task.scheduled_time}
                      onChange={(e) => updateTask(idx, 'scheduled_time', e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      min="5"
                      max="480"
                      value={task.estimated_duration_minutes}
                      onChange={(e) => updateTask(idx, 'estimated_duration_minutes', parseInt(e.target.value) || 30)}
                      className="h-8 text-xs"
                    />
                    <span className="text-xs text-muted-foreground whitespace-nowrap">min</span>
                  </div>
                </div>
              </div>
              {tasks.length > 1 && (
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive" onClick={() => removeTask(idx)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          ))}

          <Button variant="outline" size="sm" onClick={addTask} className="w-full">
            <Plus className="h-4 w-4 mr-1.5" />
            Add Another Task
          </Button>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Saving...' : `Save & Publish (${tasks.filter(t => t.title.trim()).length} tasks)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
