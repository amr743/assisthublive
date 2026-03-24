import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Calendar } from '@/components/ui/calendar';
import { Lock, AlertCircle } from 'lucide-react';

interface Task {
  id: string;
  title: string;
  description: string;
  task_type: string;
  status: string;
  scheduled_time: string | null;
  estimated_duration_minutes: number;
  priority: number;
  is_overdue?: boolean;
  is_past_due?: boolean;
  is_locked?: boolean;
  source_type?: string;
  customer_id?: string;
  student_id?: string;
}

interface PlannerCalendarProps {
  tasks: Task[];
  selectedDate: Date;
  onDateChange: (date: Date) => void;
  onTaskClick?: (task: Task) => void;
}

const TASK_COLORS: Record<string, string> = {
  lead_work: 'bg-blue-500/20 border-blue-500/50 text-blue-700 dark:text-blue-300',
  follow_up: 'bg-green-500/20 border-green-500/50 text-green-700 dark:text-green-300',
  ticket: 'bg-orange-500/20 border-orange-500/50 text-orange-700 dark:text-orange-300',
  coaching: 'bg-purple-500/20 border-purple-500/50 text-purple-700 dark:text-purple-300',
  monitoring: 'bg-indigo-500/20 border-indigo-500/50 text-indigo-700 dark:text-indigo-300',
  learning_report: 'bg-teal-500/20 border-teal-500/50 text-teal-700 dark:text-teal-300',
  meeting: 'bg-cyan-500/20 border-cyan-500/50 text-cyan-700 dark:text-cyan-300',
  break: 'bg-rose-500/20 border-rose-500/50 text-rose-700 dark:text-rose-300',
  manual: 'bg-muted border-border text-foreground',
};

// Time slots from 6 AM to 10 PM in 30-min increments
const TIME_SLOTS: string[] = [];
for (let h = 6; h <= 22; h++) {
  TIME_SLOTS.push(`${h.toString().padStart(2, '0')}:00`);
  if (h < 22) TIME_SLOTS.push(`${h.toString().padStart(2, '0')}:30`);
}

function parseTime(time: string): number {
  const parts = time.split(':');
  return parseInt(parts[0]) * 60 + parseInt(parts[1]);
}

function formatTimeLabel(time: string): string {
  const [h, m] = time.split(':');
  const hour = parseInt(h);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
  return `${displayHour}:${m} ${ampm}`;
}

export function PlannerCalendar({ tasks, selectedDate, onDateChange, onTaskClick }: PlannerCalendarProps) {
  const [expandedTask, setExpandedTask] = useState<string | null>(null);

  // Map tasks to time slots
  const scheduledTasks = useMemo(() => {
    return tasks
      .filter(t => t.scheduled_time)
      .map(t => {
        const timeStr = t.scheduled_time!.substring(0, 5); // "HH:MM"
        const startMin = parseTime(timeStr);
        const endMin = startMin + (t.estimated_duration_minutes || 30);
        return { ...t, startMin, endMin, timeStr };
      });
  }, [tasks]);

  const unscheduledTasks = useMemo(() => tasks.filter(t => !t.scheduled_time), [tasks]);

  const getTasksInSlot = (slotTime: string) => {
    const slotMin = parseTime(slotTime);
    const slotEndMin = slotMin + 30;
    return scheduledTasks.filter(t => t.startMin < slotEndMin && t.endMin > slotMin);
  };

  return (
    <div className="grid gap-4 md:grid-cols-[280px_1fr]">
      <Card>
        <CardContent className="p-3">
          <Calendar
            mode="single"
            selected={selectedDate}
            onSelect={(date) => date && onDateChange(date)}
            className="pointer-events-auto"
          />
          {/* Unscheduled tasks */}
          {unscheduledTasks.length > 0 && (
            <div className="mt-4 space-y-2">
              <h4 className="text-xs font-semibold text-muted-foreground uppercase">Unscheduled</h4>
              {unscheduledTasks.map(task => (
                <div
                  key={task.id}
                  className={`p-2 rounded border text-xs ${TASK_COLORS[task.task_type] || TASK_COLORS.manual}`}
                >
                  <div className="flex items-center gap-1">
                          {task.is_locked && <Lock className="h-3 w-3 shrink-0" />}
                    <span className="truncate font-medium">
                      {task.title}{task.student_id ? ` (${task.student_id})` : ''}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">
            {selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y max-h-[600px] overflow-y-auto">
            {TIME_SLOTS.map((slot) => {
              const slotTasks = getTasksInSlot(slot);
              const isHour = slot.endsWith(':00');
              return (
                <div
                  key={slot}
                  className={`flex min-h-[40px] ${isHour ? '' : 'border-t-dashed'}`}
                >
                  <div className="w-16 shrink-0 text-[10px] text-muted-foreground py-1 px-2 text-right border-r">
                    {isHour ? formatTimeLabel(slot) : ''}
                  </div>
                  <div className="flex-1 px-2 py-1 flex flex-col gap-1">
                    {slotTasks.map(task => (
                      <div
                        key={`${task.id}-${slot}`}
                        className={`px-2 py-1 rounded border text-xs cursor-pointer transition-colors
                          ${TASK_COLORS[task.task_type] || TASK_COLORS.manual}
                          ${task.is_overdue && task.status !== 'completed' ? 'ring-1 ring-destructive' : ''}
                          ${task.is_past_due && !task.is_overdue && task.status !== 'completed' ? 'ring-1 ring-yellow-500' : ''}
                          ${task.status === 'completed' ? 'opacity-50 line-through' : ''}
                        `}
                        onClick={() => {
                          if (task.task_type === 'follow_up' && task.customer_id && onTaskClick) {
                            onTaskClick(task);
                          } else {
                            setExpandedTask(expandedTask === task.id ? null : task.id);
                          }
                        }}
                      >
                        <div className="flex items-center gap-1">
                          {task.is_locked && <Lock className="h-3 w-3 shrink-0" />}
                          {task.is_overdue && task.status !== 'completed' && <AlertCircle className="h-3 w-3 shrink-0 text-destructive" />}
                          {task.is_past_due && !task.is_overdue && task.status !== 'completed' && <AlertCircle className="h-3 w-3 shrink-0 text-yellow-500" />}
                          <span className="truncate font-medium">
                            {task.title}{task.student_id ? ` (${task.student_id})` : ''}
                          </span>
                          <Badge variant="outline" className="ml-auto text-[9px] h-4 shrink-0">
                            {formatTimeLabel(task.timeStr)} – {(() => {
                              const endMin = task.startMin + (task.estimated_duration_minutes || 30);
                              const eh = Math.floor(endMin / 60);
                              const em = endMin % 60;
                              return formatTimeLabel(`${eh.toString().padStart(2, '0')}:${em.toString().padStart(2, '0')}`);
                            })()}
                          </Badge>
                        </div>
                        {expandedTask === task.id && task.description && (
                          <p className="mt-1 text-muted-foreground whitespace-pre-line line-clamp-4">{task.description}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
