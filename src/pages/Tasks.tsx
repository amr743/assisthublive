import { useState } from 'react';
import { Plus, Calendar, Flag, CheckCircle2, Clock, Circle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { mockTasks, mockUsers, Task } from '@/data/mockData';
import { useAuth } from '@/contexts/AuthContext';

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
  const { user, role } = useAuth();
  const [tasks, setTasks] = useState(mockTasks);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '',
    description: '',
    priority: 'medium' as Task['priority'],
    assigneeId: ''
  });

  // Filter tasks based on role
  const filteredTasks = role === 'agent'
    ? tasks.filter(t => t.assigneeId === user?.id)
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

  const handleCreateTask = () => {
    const task: Task = {
      id: `task${Date.now()}`,
      ...newTask,
      assignerId: user?.id || '',
      status: 'todo',
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      createdAt: new Date().toISOString().split('T')[0]
    };
    setTasks([task, ...tasks]);
    setNewTask({ title: '', description: '', priority: 'medium', assigneeId: '' });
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
        {(role === 'team_leader' || role === 'manager') && (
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
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Title</label>
                  <Input
                    value={newTask.title}
                    onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                    placeholder="Task title"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Description</label>
                  <Textarea
                    value={newTask.description}
                    onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                    placeholder="Task description"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Priority</label>
                    <Select value={newTask.priority} onValueChange={(v) => setNewTask({ ...newTask, priority: v as Task['priority'] })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Assignee</label>
                    <Select value={newTask.assigneeId} onValueChange={(v) => setNewTask({ ...newTask, assigneeId: v })}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select agent" />
                      </SelectTrigger>
                      <SelectContent>
                        {mockUsers.filter(u => u.role === 'agent').map(u => (
                          <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleCreateTask} disabled={!newTask.title || !newTask.assigneeId}>Create Task</Button>
              </DialogFooter>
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
