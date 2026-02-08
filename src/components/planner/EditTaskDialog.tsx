import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useAuditLog } from '@/hooks/useAuditLog';

const ALL_TASK_TYPES = [
  { value: 'lead_work', label: 'Lead Work' },
  { value: 'follow_up', label: 'Follow-Up' },
  { value: 'ticket', label: 'Ticket / Case' },
  { value: 'coaching', label: 'Coaching' },
  { value: 'monitoring', label: 'Call Monitoring' },
  { value: 'learning_report', label: 'Learning Report' },
  { value: 'meeting', label: 'Meeting' },
  { value: 'break', label: 'Break' },
  { value: 'manual', label: 'Other / Manual' },
];

interface Task {
  id: string;
  title: string;
  description: string;
  task_type: string;
  scheduled_time: string | null;
  estimated_duration_minutes: number;
}

interface EditTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: Task | null;
  onSaved: () => void;
}

export function EditTaskDialog({ open, onOpenChange, task, onSaved }: EditTaskDialogProps) {
  const { logAction } = useAuditLog();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [taskType, setTaskType] = useState('manual');
  const [scheduledTime, setScheduledTime] = useState('09:00');
  const [duration, setDuration] = useState(30);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (task && open) {
      setTitle(task.title);
      setDescription(task.description || '');
      setTaskType(task.task_type);
      setScheduledTime(task.scheduled_time || '09:00');
      setDuration(task.estimated_duration_minutes || 30);
    }
  }, [task, open]);

  const handleSave = async () => {
    if (!task) return;
    if (!title.trim()) {
      toast.error('Task title is required');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('game_plan_tasks')
        .update({
          title: title.trim(),
          description: description.trim(),
          task_type: taskType,
          scheduled_time: scheduledTime,
          estimated_duration_minutes: duration,
        })
        .eq('id', task.id);

      if (error) throw error;

      toast.success('Task updated!');
      logAction('update', `Edited task: ${title.trim()}`, 'game_plan_tasks', task.id);
      onSaved();
      onOpenChange(false);
    } catch (error: any) {
      console.error('Error updating task:', error);
      toast.error(error.message || 'Failed to update task');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Task</DialogTitle>
          <DialogDescription>Modify task details</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label>Title</Label>
            <Input
              placeholder="Task title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <Label>Description (optional)</Label>
            <Textarea
              placeholder="Brief description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div>
            <Label>Task Type</Label>
            <Select value={taskType} onValueChange={setTaskType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ALL_TASK_TYPES.map(tt => (
                  <SelectItem key={tt.value} value={tt.value}>{tt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Scheduled Time</Label>
              <Input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
              />
            </div>
            <div>
              <Label>Duration (min)</Label>
              <Input
                type="number"
                min="5"
                max="480"
                value={duration}
                onChange={(e) => setDuration(parseInt(e.target.value) || 30)}
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
