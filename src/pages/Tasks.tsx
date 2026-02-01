import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Calendar, Flag, CheckCircle2, Clock, Circle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { mockTasks, mockUsers, Task } from '@/data/mockData';
import { useAuth } from '@/contexts/AuthContext';
import { taskSchema, TaskInput } from '@/lib/validations';

const priorityColors = {
  low: 'bg-muted text-muted-foreground',
  medium: 'bg-warning/10 text-warning border-warning/20',
  high: 'bg-destructive/10 text-destructive border-destructive/20'
};

const statusIcons = {
  todo: Circle,
  in_progress: Clock,
  completed: CheckCircle2
};

const statusColors = {
  todo: 'text-muted-foreground',
  in_progress: 'text-primary',
  completed: 'text-success'
};

export default function Tasks() {
  const { profile, role } = useAuth();
  const [tasks, setTasks] = useState(mockTasks);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const form = useForm<TaskInput>({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: '',
      description: '',
      priority: 'medium',
      assigneeId: '',
    },
  });

  // Filter tasks based on role - using profile.user_id for security
  const filteredTasks = role === 'agent'
    ? tasks.filter(t => t.assigneeId === profile?.user_id)
    : tasks;

  const todoTasks = filteredTasks.filter(t => t.status === 'todo');
  const inProgressTasks = filteredTasks.filter(t => t.status === 'in_progress');
  const completedTasks = filteredTasks.filter(t => t.status === 'completed');

  const getAssigneeName = (assigneeId: string) => {
    return mockUsers.find(u => u.id === assigneeId)?.name || 'Unassigned';
  };

  const handleStatusChange = (taskId: string, newStatus: Task['status']) => {
    setTasks(tasks.map(t => 
      t.id === taskId ? { ...t, status: newStatus } : t
    ));
  };

  const handleCreateTask = (data: TaskInput) => {
    const task: Task = {
      id: `task${Date.now()}`,
      title: data.title,
      description: data.description || '',
      priority: data.priority,
      assigneeId: data.assigneeId,
      assignerId: profile?.user_id || '',
      status: 'todo',
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      createdAt: new Date().toISOString().split('T')[0]
    };
    setTasks([task, ...tasks]);
    form.reset();
    setIsDialogOpen(false);
  };

  const TaskColumn = ({ title, tasks, status }: { title: string; tasks: Task[]; status: Task['status'] }) => {
    const StatusIcon = statusIcons[status];
    
    return (
      <div className="flex-1 min-w-[300px]">
        <div className="flex items-center gap-2 mb-4">
          <StatusIcon className={`h-5 w-5 ${statusColors[status]}`} />
          <h3 className="font-semibold text-foreground">{title}</h3>
          <Badge variant="secondary" className="ml-auto">{tasks.length}</Badge>
        </div>
        <div className="space-y-3">
          {tasks.map((task) => (
            <Card key={task.id} className="hover:shadow-md transition-shadow cursor-pointer">
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <h4 className="font-medium text-foreground">{task.title}</h4>
                  <Badge variant="outline" className={priorityColors[task.priority]}>
                    <Flag className="h-3 w-3 mr-1" />
                    {task.priority}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{task.description}</p>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">{getAssigneeName(task.assigneeId)}</span>
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    {task.dueDate}
                  </div>
                </div>
                {status !== 'completed' && (
                  <div className="flex gap-2 mt-3">
                    {status === 'todo' && (
                      <Button size="sm" variant="outline" className="flex-1" onClick={() => handleStatusChange(task.id, 'in_progress')}>
                        Start
                      </Button>
                    )}
                    {status === 'in_progress' && (
                      <Button size="sm" variant="outline" className="flex-1" onClick={() => handleStatusChange(task.id, 'completed')}>
                        Complete
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
          {tasks.length === 0 && (
            <div className="text-center py-8 text-muted-foreground text-sm">
              No tasks
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Tasks</h1>
          <p className="text-muted-foreground mt-1">
            {role === 'agent' ? 'Your assigned tasks' : 'Manage team tasks and assignments'}
          </p>
        </div>
        {['team_leader', 'operation_manager', 'business_line_manager', 'admin', 'coach', 'lnd_management'].includes(role) && (
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                New Task
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Task</DialogTitle>
                <DialogDescription>
                  Assign a new task to a team member
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleCreateTask)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Title</FormLabel>
                        <FormControl>
                          <Input placeholder="Task title" maxLength={200} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Task description" maxLength={2000} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="priority"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Priority</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="low">Low</SelectItem>
                              <SelectItem value="medium">Medium</SelectItem>
                              <SelectItem value="high">High</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="assigneeId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Assignee</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select agent" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {mockUsers.filter(u => u.role === 'agent').map(u => (
                                <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                    <Button type="submit">Create Task</Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Kanban Board */}
      <div className="flex gap-6 overflow-x-auto pb-4">
        <TaskColumn title="To Do" tasks={todoTasks} status="todo" />
        <TaskColumn title="In Progress" tasks={inProgressTasks} status="in_progress" />
        <TaskColumn title="Completed" tasks={completedTasks} status="completed" />
      </div>
    </div>
  );
}
