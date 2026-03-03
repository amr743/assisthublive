import { ClipboardList, Clock, User, Play, Timer, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { format, formatDistanceToNow } from 'date-fns';

interface Task {
  id: string;
  title: string;
  description: string | null;
  due_at: string | null;
  scheduled_time: string | null;
  estimated_duration_minutes: number;
  status: string;
  task_type: string;
  assigned_by_name?: string;
}

interface ActiveTaskCardProps {
  task: Task | null;
  onMarkComplete?: (taskId: string) => void;
  onStartTask?: (taskId: string) => void;
}

export function ActiveTaskCard({ task, onMarkComplete, onStartTask }: ActiveTaskCardProps) {
  const statusColors: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
    in_progress: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    completed: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
    rolled_over: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  };

  const taskTypeColors: Record<string, string> = {
    lead_work: 'bg-blue-500/10 text-blue-500 border-blue-500/30',
    follow_up: 'bg-green-500/10 text-green-500 border-green-500/30',
    ticket: 'bg-orange-500/10 text-orange-500 border-orange-500/30',
    coaching: 'bg-purple-500/10 text-purple-500 border-purple-500/30',
    monitoring: 'bg-indigo-500/10 text-indigo-500 border-indigo-500/30',
    learning_report: 'bg-teal-500/10 text-teal-500 border-teal-500/30',
    meeting: 'bg-cyan-500/10 text-cyan-500 border-cyan-500/30',
    break: 'bg-rose-500/10 text-rose-500 border-rose-500/30',
    manual: 'bg-gray-500/10 text-gray-500 border-gray-500/30',
  };

  const formatScheduledTime = (time: string | null) => {
    if (!time) return null;
    // Handle both HH:MM and full timestamp formats
    if (time.includes('T')) {
      return format(new Date(time), 'h:mm a');
    }
    // HH:MM format
    const [hours, minutes] = time.split(':');
    const date = new Date();
    date.setHours(parseInt(hours), parseInt(minutes));
    return format(date, 'h:mm a');
  };

  if (!task) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ClipboardList className="h-5 w-5 text-primary" />
            Active Task
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            No active tasks assigned. Great job!
          </p>
        </CardContent>
      </Card>
    );
  }

  const isOverdue = (() => {
    if (!task.scheduled_time || task.status === 'completed') return false;
    const todayStr = new Date().toISOString().split('T')[0];
    const [sh, sm] = task.scheduled_time.split(':');
    const endTime = new Date(`${todayStr}T${sh}:${sm}:00`);
    endTime.setMinutes(endTime.getMinutes() + (task.estimated_duration_minutes || 30));
    return new Date() > endTime;
  })();

  const isPastDue = (() => {
    if (!task.scheduled_time || task.status === 'completed' || isOverdue) return false;
    // We don't have actual_start_time in this interface, so check if current time > scheduled start
    const todayStr = new Date().toISOString().split('T')[0];
    const [sh, sm] = task.scheduled_time.split(':');
    const scheduledStart = new Date(`${todayStr}T${sh}:${sm}:00`);
    return task.status === 'in_progress' && new Date() > scheduledStart;
  })();

  const endTimeStr = (() => {
    if (!task.scheduled_time) return null;
    const [sh, sm] = task.scheduled_time.split(':');
    const endDate = new Date();
    endDate.setHours(parseInt(sh), parseInt(sm));
    endDate.setMinutes(endDate.getMinutes() + (task.estimated_duration_minutes || 30));
    return format(endDate, 'h:mm a');
  })();

  return (
    <Card className={isOverdue ? 'border-destructive/50' : isPastDue ? 'border-yellow-500/50' : ''}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ClipboardList className="h-5 w-5 text-primary" />
          Active Task
          {isOverdue && (
            <Badge variant="destructive" className="text-xs flex items-center gap-1">
              <AlertCircle className="h-3 w-3" />
              Overdue
            </Badge>
          )}
          {isPastDue && (
            <Badge className="text-xs flex items-center gap-1 bg-yellow-500/15 text-yellow-700 dark:text-yellow-300 border-yellow-500/30">
              <AlertCircle className="h-3 w-3" />
              Past Due
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-medium text-sm flex-1">{task.title}</h3>
          <div className="flex items-center gap-2 flex-shrink-0">
            <Badge variant="outline" className={taskTypeColors[task.task_type] || taskTypeColors.manual}>
              {task.task_type.replace('_', ' ')}
            </Badge>
            <Badge className={statusColors[task.status] || statusColors.pending}>
              {task.status.replace('_', ' ')}
            </Badge>
          </div>
        </div>
        
        {task.description && (
          <p className="text-sm text-muted-foreground line-clamp-2">{task.description}</p>
        )}
        
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-4">
            {task.scheduled_time && (
              <div className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                <span>{formatScheduledTime(task.scheduled_time)} – {endTimeStr}</span>
              </div>
            )}
            {!task.scheduled_time && (
              <div className="flex items-center gap-1">
                <Timer className="h-3 w-3" />
                <span>{task.estimated_duration_minutes} min</span>
              </div>
            )}
          </div>
          {task.assigned_by_name && (
            <div className="flex items-center gap-1">
              <User className="h-3 w-3" />
              <span>Assigned by {task.assigned_by_name}</span>
            </div>
          )}
        </div>
        
        {task.status !== 'completed' && (
          <div className="flex gap-2 mt-2">
            {task.status === 'pending' && onStartTask && (
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => onStartTask(task.id)}
              >
                <Play className="mr-2 h-3 w-3" />
                Start Task
              </Button>
            )}
            {onMarkComplete && (
              <Button
                variant={task.status === 'in_progress' ? 'default' : 'outline'}
                size="sm"
                className="flex-1"
                onClick={() => onMarkComplete(task.id)}
              >
                Mark as Complete
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
