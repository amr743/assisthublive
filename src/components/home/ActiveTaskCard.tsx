import { ClipboardList, Clock, User } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { format, formatDistanceToNow } from 'date-fns';

interface Task {
  id: string;
  title: string;
  description: string | null;
  due_at: string | null;
  status: string;
  assigned_by_name?: string;
}

interface ActiveTaskCardProps {
  task: Task | null;
  onMarkComplete?: (taskId: string) => void;
}

export function ActiveTaskCard({ task, onMarkComplete }: ActiveTaskCardProps) {
  const statusColors: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
    in_progress: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    completed: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ClipboardList className="h-5 w-5 text-primary" />
          Active Task
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-start justify-between">
          <h3 className="font-medium text-sm">{task.title}</h3>
          <Badge className={statusColors[task.status] || statusColors.pending}>
            {task.status.replace('_', ' ')}
          </Badge>
        </div>
        {task.description && (
          <p className="text-sm text-muted-foreground line-clamp-2">{task.description}</p>
        )}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          {task.assigned_by_name && (
            <div className="flex items-center gap-1">
              <User className="h-3 w-3" />
              <span>Assigned by {task.assigned_by_name}</span>
            </div>
          )}
          {task.due_at && (
            <div className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              <span>Due {formatDistanceToNow(new Date(task.due_at), { addSuffix: true })}</span>
            </div>
          )}
        </div>
        {task.status !== 'completed' && onMarkComplete && (
          <Button
            variant="outline"
            size="sm"
            className="w-full mt-2"
            onClick={() => onMarkComplete(task.id)}
          >
            Mark as Complete
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
