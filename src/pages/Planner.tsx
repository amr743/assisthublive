import { useState, useEffect, useCallback, useRef } from 'react';
import { useCustomerProfile } from '@/contexts/CustomerProfileContext';
import { Calendar as CalendarIcon, Plus, Clock, CheckSquare, Play, Users, Sparkles, Bell, AlertCircle, Timer, Pause, Lock, ChevronDown, ChevronRight, CalendarDays, Search, Wand2, Pencil, Trash2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { AIPlannerChat } from '@/components/planner/AIPlannerChat';
import { TargetUserSelector } from '@/components/planner/TargetUserSelector';
import { TeamPlanPublisher } from '@/components/planner/TeamPlanPublisher';
import { PlannerCalendar } from '@/components/planner/PlannerCalendar';
import { QuickPlanDialog } from '@/components/planner/QuickPlanDialog';
import { EditTaskDialog } from '@/components/planner/EditTaskDialog';
import { DeleteTaskDialog } from '@/components/planner/DeleteTaskDialog';
import { DeletePlanDialog } from '@/components/planner/DeletePlanDialog';
import { PlanHistoryTab } from '@/components/planner/PlanHistoryTab';
import { TaskComments } from '@/components/planner/TaskComments';
import { useAuditLog } from '@/hooks/useAuditLog';
import { useArchiveYesterdayPlan } from '@/hooks/useArchiveYesterdayPlan';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';

interface PoolDistribution {
  pool: string;
  percentage: number;
  label: string;
}

interface Task {
  id: string;
  title: string;
  description: string;
  task_type: string;
  status: string;
  scheduled_time: string | null;
  estimated_duration_minutes: number;
  actual_start_time: string | null;
  actual_end_time: string | null;
  priority: number;
  alarm_enabled: boolean;
  pool_category?: string;
  is_overdue?: boolean;
  is_past_due?: boolean;
  is_locked?: boolean;
  source_type?: string;
  action_items?: any[];
  customer_id?: string;
  student_id?: string;
}

interface TeamMemberPlan {
  userId: string;
  name: string;
  crmName: string;
  role?: string;
  planId: string | null;
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  tasks: Task[];
  expanded: boolean;
}

interface PlanHistoryEntry {
  id: string;
  plan_id: string | null;
  task_id: string | null;
  user_id: string;
  event_type: 'create' | 'update' | 'delete' | 'status_change';
  before_state: Record<string, any> | null;
  after_state: Record<string, any> | null;
  changed_by: string | null;
  changed_at: string;
}

const DEFAULT_POOLS: PoolDistribution[] = [
  { pool: 'M0', percentage: 0, label: 'M0 (New Registration)' },
  { pool: 'M1', percentage: 0, label: 'M1 (1 Month)' },
  { pool: 'UPGRADE', percentage: 0, label: 'Upgrade (2 Months)' },
  { pool: 'PERIOD', percentage: 0, label: 'Period (3+ Months)' },
];

const ALL_TASK_TYPES = [
  { value: 'lead_work', label: 'Sourcing' },
  { value: 'follow_up', label: 'Candidate Follow-Up' },
  { value: 'ticket', label: 'Ticket / Case' },
  { value: 'coaching', label: 'Coaching' },
  { value: 'monitoring', label: 'Call Monitoring' },
  { value: 'learning_report', label: 'Learning Report' },
  { value: 'meeting', label: 'Meeting' },
  { value: 'break', label: 'Break' },
  { value: 'manual', label: 'Other / Manual' },
];

const taskTypeColors: Record<string, string> = {
  'lead_work': 'bg-blue-500/10 text-blue-500 border-blue-500/30',
  'follow_up': 'bg-green-500/10 text-green-500 border-green-500/30',
  'ticket': 'bg-orange-500/10 text-orange-500 border-orange-500/30',
  'coaching': 'bg-purple-500/10 text-purple-500 border-purple-500/30',
  'monitoring': 'bg-indigo-500/10 text-indigo-500 border-indigo-500/30',
  'learning_report': 'bg-teal-500/10 text-teal-500 border-teal-500/30',
  'meeting': 'bg-cyan-500/10 text-cyan-500 border-cyan-500/30',
  'break': 'bg-rose-500/10 text-rose-500 border-rose-500/30',
  'manual': 'bg-gray-500/10 text-gray-500 border-gray-500/30',
};

export default function Planner() {
  const { role, profile, user } = useAuth();
  const { openCustomerProfile } = useCustomerProfile();
  const { logAction } = useAuditLog();
  useArchiveYesterdayPlan();
  const fetchTeamPlansRef = useRef<(() => void) | null>(null);
  const [activeTab, setActiveTab] = useState('my-plan');
  const [pools, setPools] = useState<PoolDistribution[]>(DEFAULT_POOLS);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [planExists, setPlanExists] = useState(false);
  const [showAIChat, setShowAIChat] = useState(false);
  const [showManualDialog, setShowManualDialog] = useState(false);
  const [showPublishDialog, setShowPublishDialog] = useState(false);
  const [showAddTaskDialog, setShowAddTaskDialog] = useState(false);
  const [targetUserId, setTargetUserId] = useState<string | null>(null);
  const [targetCrmName, setTargetCrmName] = useState<string | null>(null);
  const [teamPlans, setTeamPlans] = useState<TeamMemberPlan[]>([]);
  const [expandedActionItems, setExpandedActionItems] = useState<Set<string>>(new Set());
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [calendarTasks, setCalendarTasks] = useState<Task[]>([]);
  const [currentPlanId, setCurrentPlanId] = useState<string | null>(null);
  const [planHistory, setPlanHistory] = useState<PlanHistoryEntry[]>([]);
  const [teamSearch, setTeamSearch] = useState('');

  // Add Task dialog state
  const [addTaskTitle, setAddTaskTitle] = useState('');
  const [addTaskDesc, setAddTaskDesc] = useState('');
  const [addTaskType, setAddTaskType] = useState('manual');
  const [addTaskTime, setAddTaskTime] = useState('09:00');
  const [addTaskDuration, setAddTaskDuration] = useState(30);
  const [addTaskSaving, setAddTaskSaving] = useState(false);

  // Team AI target
  const [teamAITarget, setTeamAITarget] = useState<{ userId: string; crmName: string; name: string } | null>(null);
  const [showTeamAIChat, setShowTeamAIChat] = useState(false);

  // Quick plan dialog state
  const [quickPlanTarget, setQuickPlanTarget] = useState<{ userId: string; crmName: string; name: string } | null>(null);
  const [showQuickPlanDialog, setShowQuickPlanDialog] = useState(false);

  // Multi-select for team members
  const [selectedTeamMembers, setSelectedTeamMembers] = useState<Set<string>>(new Set());

  // Edit / Delete task dialog state
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [deletingTask, setDeletingTask] = useState<{ id: string; title: string } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Delete entire plan dialog state
  const [deletingPlan, setDeletingPlan] = useState<{ planId: string; memberName: string } | null>(null);
  const [showDeletePlanConfirm, setShowDeletePlanConfirm] = useState(false);

  // Manual plan dialog state
  const [manualTaskTitle, setManualTaskTitle] = useState('');
  const [manualTaskDesc, setManualTaskDesc] = useState('');
  const [manualTaskTime, setManualTaskTime] = useState('09:00');
  const [manualTaskDuration, setManualTaskDuration] = useState(30);

  // Role-based configuration
  const isBasicAgent = role === 'agent' || role === 'trainee';
  const isManagement = ['senior_agent', 'team_leader', 'operation_manager', 'business_line_manager', 'admin'].includes(role);
  const pageTitle = isBasicAgent ? 'My Daily Workflow' : 'Planner';
  const canGeneratePlans = ['team_leader', 'coach', 'senior_agent', 'operation_manager', 'business_line_manager', 'admin', 'trainer'].includes(role);
  const canPublish = ['team_leader', 'senior_agent', 'operation_manager', 'business_line_manager', 'admin'].includes(role);
  const canViewTeamPlans = !isBasicAgent;

  useEffect(() => {
    fetchTodaysPlan();
  }, []);

  // Realtime subscription for own plan updates
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`planner-realtime-${user.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'game_plan_tasks',
        filter: `user_id=eq.${user.id}`
      }, () => {
        fetchTodaysPlan();
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'daily_game_plans',
        filter: `user_id=eq.${user.id}`
      }, () => {
        fetchTodaysPlan();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user?.id]);

  // Realtime subscription for team plans tab
  useEffect(() => {
    if (!canViewTeamPlans || activeTab !== 'team-plans') return;

    const teamChannel = supabase
      .channel('team-plans-realtime')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'game_plan_tasks'
      }, () => {
        // fetchTeamPlans is defined below via useCallback - safe to call here
        fetchTeamPlansRef.current?.();
      })
      .subscribe();

    return () => { supabase.removeChannel(teamChannel); };
  }, [canViewTeamPlans, activeTab]);

  // Helper: fetch IUR slots and bookings as virtual tasks for a given user and date
  const fetchIURVirtualTasks = async (userId: string, dateStr: string): Promise<Task[]> => {
    const virtualTasks: Task[] = [];
    try {
      // Fetch IUR slots for this user on this date
      const { data: iurSlots } = await supabase
        .from('iur_slots')
        .select('id, slot_date, slot_time, unit_number')
        .eq('user_id', userId)
        .eq('slot_date', dateStr)
        .order('slot_time');

      // Fetch IUR bookings by this user with slot and customer details
      const { data: iurBookings } = await supabase
        .from('iur_bookings')
        .select('id, slot_id, customer_id, week_number, iur_slots(slot_date, slot_time, unit_number), customers(name, student_id)')
        .eq('booked_by', userId);

      const todayBookings = (iurBookings || []).filter((b: any) => b.iur_slots?.slot_date === dateStr);
      const bookedSlotIds = new Set(todayBookings.map((b: any) => b.slot_id));

      // Add booked IUR slots as follow_up tasks
      for (const booking of todayBookings) {
        const slot = (booking as any).iur_slots;
        const customer = (booking as any).customers;
        if (!slot) continue;
        virtualTasks.push({
          id: `iur-booking-${booking.id}`,
          title: `IUR Class: Unit ${slot.unit_number} — ${customer?.name || 'Student'}`,
          description: `IUR booking for ${customer?.name || 'Student'} (${customer?.student_id || 'N/A'}), Week ${booking.week_number}`,
          task_type: 'follow_up',
          status: 'pending',
          scheduled_time: slot.slot_time?.slice(0, 5) || null,
          estimated_duration_minutes: 25,
          actual_start_time: null,
          actual_end_time: null,
          priority: 1,
          alarm_enabled: true,
          is_locked: true,
          is_overdue: false,
          source_type: 'iur_booking',
          customer_id: booking.customer_id,
        });
      }

      // Add open (unbooked) IUR slots as tasks
      for (const slot of (iurSlots || [])) {
        if (bookedSlotIds.has(slot.id)) continue; // already covered above
        virtualTasks.push({
          id: `iur-slot-${slot.id}`,
          title: `IUR Slot: Unit ${slot.unit_number} (Open)`,
          description: `Open IUR slot available for booking. Go to Start Live Call → IUR Booking to assign a student.`,
          task_type: 'follow_up',
          status: 'pending',
          scheduled_time: slot.slot_time?.slice(0, 5) || null,
          estimated_duration_minutes: 25,
          actual_start_time: null,
          actual_end_time: null,
          priority: 2,
          alarm_enabled: false,
          is_locked: true,
          is_overdue: false,
          source_type: 'iur_slot',
        });
      }
    } catch (err) {
      console.error('Error fetching IUR virtual tasks:', err);
    }
    return virtualTasks;
  };

  const fetchTodaysPlan = async () => {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) return;

      const today = new Date().toISOString().split('T')[0];

      const { data: planData } = await supabase
        .from('daily_game_plans')
        .select('*')
        .eq('user_id', authUser.id)
        .eq('plan_date', today)
        .single();

      if (planData) {
        setPlanExists(true);
        setCurrentPlanId(planData.id);
        fetchPlanHistory(planData.id);
        
        const { data: tasksData } = await supabase
          .from('game_plan_tasks')
          .select('*')
          .eq('plan_id', planData.id)
          .order('scheduled_time', { ascending: true, nullsFirst: false })
          .order('priority', { ascending: true });

        if (tasksData) {
          const now = new Date();
          
          const mappedPlanTasks = tasksData.map(t => {
            let is_overdue = false;
            let is_past_due = false;
            
            if (t.scheduled_time && t.status !== 'completed') {
              const todayStr = now.toISOString().split('T')[0];
              const [sh, sm] = t.scheduled_time.split(':');
              const endTime = new Date(`${todayStr}T${sh}:${sm}:00`);
              endTime.setMinutes(endTime.getMinutes() + (t.estimated_duration_minutes || 30));
              is_overdue = now > endTime;
              
              if (t.actual_start_time) {
                const scheduledStart = new Date(`${todayStr}T${sh}:${sm}:00`);
                const actualStart = new Date(t.actual_start_time);
                is_past_due = actualStart > scheduledStart;
              }
            }
            
            return {
              ...t,
              is_overdue,
              is_past_due,
              action_items: Array.isArray(t.action_items) ? t.action_items : []
            };
          });

          // Auto-inject IUR slots/bookings as virtual tasks
          const iurVirtualTasks = await fetchIURVirtualTasks(authUser.id, today);
          const existingIURKeys = new Set(
            mappedPlanTasks
              .filter(t => t.source_type === 'iur_booking' || t.source_type === 'iur_slot')
              .map(t => `${t.source_type}::${t.scheduled_time || t.title}`)
          );
          const uniqueIUR = iurVirtualTasks.filter(t => !existingIURKeys.has(`${t.source_type}::${t.scheduled_time || t.title}`));
          setTasks([...mappedPlanTasks, ...uniqueIUR]);
        }

        const rules = planData.plan_rules as { poolDistributions?: PoolDistribution[] } | null;
        if (rules?.poolDistributions) {
          setPools(prev => prev.map(p => {
            const saved = rules.poolDistributions?.find((s) => s.pool === p.pool);
            return saved ? { ...p, percentage: saved.percentage } : p;
          }));
        }
      } else {
        setPlanExists(false);
        setCurrentPlanId(null);
        setPlanHistory([]);

        // Even without a plan, show IUR slots as tasks
        const iurVirtualTasks = await fetchIURVirtualTasks(authUser.id, today);
        if (iurVirtualTasks.length > 0) {
          setTasks(iurVirtualTasks);
        } else {
          setTasks([]);
        }
      }
    } catch (error) {
      console.error('Error fetching plan:', error);
    }
  };

  const fetchPlanHistory = async (planId: string) => {
    const { data, error } = await supabase
      .from('daily_game_plan_history')
      .select('*')
      .eq('plan_id', planId)
      .order('changed_at', { ascending: true });

    if (error) {
      console.error('Error fetching plan history:', error);
      return;
    }

    setPlanHistory((data || []) as PlanHistoryEntry[]);
  };

  const fetchTeamPlans = useCallback(async () => {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) return;

      const today = new Date().toISOString().split('T')[0];
      const currentTime = format(new Date(), 'HH:mm');

      // Get hierarchy member IDs
      let memberIds: string[] = [];
      if (role === 'senior_agent') {
        const { data } = await supabase.rpc('get_small_team_members', { _user_id: authUser.id });
        memberIds = (data || []).filter((id: string) => id !== authUser.id);
      } else {
        const { data: hierarchyData } = await supabase.rpc('get_hierarchy_members', { _user_id: authUser.id });
        memberIds = (hierarchyData || []).filter((id: string) => id !== authUser.id);
      }

      if (memberIds.length === 0) {
        setTeamPlans([]);
        return;
      }

      // Get profiles with roles
      const { data: profiles } = await supabase
        .from('profiles_public')
        .select('user_id, name, crm_name')
        .in('user_id', memberIds);

      // Get plans for today
      const { data: plans } = await supabase
        .from('daily_game_plans')
        .select('id, user_id')
        .in('user_id', memberIds)
        .eq('plan_date', today);

      // Get tasks for these plans
      const planIds = (plans || []).map(p => p.id);
      let allTasks: any[] = [];
      if (planIds.length > 0) {
        const { data: tasksData } = await supabase
          .from('game_plan_tasks')
          .select('*')
          .in('plan_id', planIds)
          .order('priority', { ascending: true });
        allTasks = tasksData || [];
      }

      // Build team plan view
      const memberPlans: TeamMemberPlan[] = (profiles || []).map(p => {
        const plan = (plans || []).find(pl => pl.user_id === p.user_id);
        const memberTasks = plan ? allTasks.filter(t => t.plan_id === plan.id) : [];
        const now = new Date();
        const todayStr = now.toISOString().split('T')[0];
        const mappedTasks = memberTasks.map(t => {
          let is_overdue = false;
          let is_past_due = false;
          
          if (t.scheduled_time && t.status !== 'completed') {
            const [sh, sm] = t.scheduled_time.split(':');
            const endTime = new Date(`${todayStr}T${sh}:${sm}:00`);
            endTime.setMinutes(endTime.getMinutes() + (t.estimated_duration_minutes || 30));
            is_overdue = now > endTime;
            
            if (t.actual_start_time) {
              const scheduledStart = new Date(`${todayStr}T${sh}:${sm}:00`);
              const actualStart = new Date(t.actual_start_time);
              is_past_due = actualStart > scheduledStart;
            }
          }
          
          return {
            ...t,
            is_overdue,
            is_past_due,
            action_items: Array.isArray(t.action_items) ? t.action_items : []
          };
        });
        const completedTasks = mappedTasks.filter(t => t.status === 'completed').length;
        const overdueTasks = mappedTasks.filter(t => t.is_overdue && t.status !== 'completed').length;

        return {
          userId: p.user_id,
          name: p.name || 'Unknown',
          crmName: p.crm_name || '',
          planId: plan?.id || null,
          totalTasks: mappedTasks.length,
          completedTasks,
          overdueTasks,
          tasks: mappedTasks,
          expanded: false
        };
      });

      setTeamPlans(memberPlans);
    } catch (error) {
      console.error('Error fetching team plans:', error);
    }
  }, [role]);

  // Keep ref in sync for realtime callback
  fetchTeamPlansRef.current = fetchTeamPlans;

  useEffect(() => {
    if (activeTab === 'team-plans' && canViewTeamPlans) {
      fetchTeamPlans();
    }
  }, [activeTab, canViewTeamPlans, fetchTeamPlans]);

  // Fetch follow-ups for calendar
  const fetchCalendarFollowUps = useCallback(async (date: Date) => {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) return;

      const dateStr = format(date, 'yyyy-MM-dd');
      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const dayOfWeek = dayNames[date.getDay()];

      // Fetch follow_up_schedules for the date
      const { data: followUps } = await supabase
        .from('follow_up_schedules')
        .select('*, customers(id, name, student_id)')
        .eq('agent_id', authUser.id)
        .eq('scheduled_date', dateStr)
        .eq('status', 'pending');

      const followUpTasks: Task[] = [];
      const existingCustomerIds = new Set<string>();

      if (followUps) {
        for (const fu of followUps) {
          const customer = (fu as any).customers;
          if (customer?.id) existingCustomerIds.add(customer.id);
          followUpTasks.push({
            id: `fu-${fu.id}`,
            title: `Follow-up: ${customer?.name || 'Customer'}`,
            description: fu.notes || 'Scheduled follow-up call',
            task_type: 'follow_up',
            status: 'pending',
            scheduled_time: fu.scheduled_time,
            estimated_duration_minutes: 15,
            actual_start_time: null,
            actual_end_time: null,
            priority: 0,
            alarm_enabled: true,
            is_locked: true,
            is_overdue: false,
            source_type: 'follow_up',
            customer_id: customer?.id || undefined,
            student_id: customer?.student_id || undefined,
          });
        }
      }

      // Fetch recurring follow-ups by day-of-week
      const { data: recurringCustomers } = await supabase
        .from('customers')
        .select('id, name, student_id, follow_up_time')
        .eq('created_by', authUser.id)
        .eq('follow_up_day', dayOfWeek)
        .not('follow_up_day', 'is', null);

      if (recurringCustomers) {
        for (const c of recurringCustomers) {
          if (!existingCustomerIds.has(c.id)) {
            followUpTasks.push({
              id: `rfu-${c.id}`,
              title: `Follow-up: ${c.name}`,
              description: `Recurring follow-up (${c.student_id})`,
              task_type: 'follow_up',
              status: 'pending',
              scheduled_time: c.follow_up_time || null,
              estimated_duration_minutes: 15,
              actual_start_time: null,
              actual_end_time: null,
              priority: 0,
              alarm_enabled: true,
              is_locked: true,
              is_overdue: false,
              source_type: 'follow_up',
              customer_id: c.id,
              student_id: c.student_id || undefined,
            });
          }
        }
      }

      // Also inject IUR slots/bookings for the calendar date
      const iurVirtualTasks = await fetchIURVirtualTasks(authUser.id, dateStr);
      const followUpTitles = new Set(followUpTasks.map(t => t.title));
      const uniqueIUR = iurVirtualTasks.filter(t => !followUpTitles.has(t.title));

      setCalendarTasks([...followUpTasks, ...uniqueIUR]);
    } catch (error) {
      console.error('Error fetching follow-ups:', error);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'calendar') {
      fetchCalendarFollowUps(calendarDate);
    }
  }, [activeTab, calendarDate, fetchCalendarFollowUps]);

  // Merge plan tasks with calendar follow-ups for Calendar view
  const mergedCalendarTasks = (() => {
    const today = new Date().toISOString().split('T')[0];
    const calDateStr = format(calendarDate, 'yyyy-MM-dd');
    // Only merge main plan tasks when viewing today
    const planTasks = calDateStr === today ? tasks : [];
    // Deduplicate: remove follow-up tasks from calendarTasks that already exist in planTasks
    const planFollowUpIds = new Set(planTasks.filter(t => t.source_type === 'follow_up').map(t => t.title));
    const uniqueFollowUps = calendarTasks.filter(t => !planFollowUpIds.has(t.title));
    return [...planTasks, ...uniqueFollowUps];
  })();

  const handleGeneratePlan = async () => {
    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (!authUser) return;

    setIsGenerating(true);

    try {
      const manualTasks = manualTaskTitle ? [{
        title: manualTaskTitle,
        description: manualTaskDesc,
        scheduledTime: manualTaskTime,
        priority: 1
      }] : [];

      const { data, error } = await supabase.functions.invoke('generate-game-plan', {
        body: {
          userId: targetUserId || authUser.id,
          planDate: new Date().toISOString().split('T')[0],
          poolDistributions: pools.filter(p => p.percentage > 0),
          manualTasks,
          targetCrmName
        }
      });

      if (error) throw error;

      if (data?.success) {
        toast.success('Game plan generated!');
        setPlanExists(true);
        setManualTaskTitle('');
        setManualTaskDesc('');
        setManualTaskTime('09:00');
        setManualTaskDuration(30);
        setShowManualDialog(false);
        fetchTodaysPlan();
        logAction('form_submit', 'Generated manual game plan', 'plan', undefined, { taskCount: data.tasks?.length });
      } else {
        toast.error(data?.message || 'Failed to generate plan');
      }
    } catch (error: any) {
      console.error('Error generating plan:', error);
      toast.error(error.message || 'Failed to generate plan');
    } finally {
      setIsGenerating(false);
    }
  };

  const buildPersistedAIPlanTasks = async (userId: string, generatedTasks: any[], planDate: string) => {
    const iurVirtualTasks = await fetchIURVirtualTasks(userId, planDate);
    const blockedTimes = new Set(
      iurVirtualTasks
        .map(task => task.scheduled_time)
        .filter((time): time is string => Boolean(time))
    );

    const normalizedGeneratedTasks = generatedTasks
      .filter(task => {
        const scheduledTime = typeof task.scheduled_time === 'string'
          ? task.scheduled_time.slice(0, 5)
          : null;

        return !scheduledTime || !blockedTimes.has(scheduledTime);
      })
      .map((task, idx) => ({
        title: task.title,
        description: task.description || '',
        task_type: task.task_type,
        scheduled_time: typeof task.scheduled_time === 'string' ? task.scheduled_time.slice(0, 5) : null,
        estimated_duration_minutes: task.estimated_duration_minutes || 30,
        priority: task.priority || idx + 1,
        status: 'pending',
        alarm_enabled: true,
        is_locked: false,
        source_type: 'ai_generated',
        customer_id: null,
        action_items: [],
      }));

    const normalizedIURTasks = iurVirtualTasks.map((task, idx) => ({
      title: task.title,
      description: task.description || '',
      task_type: task.task_type,
      scheduled_time: task.scheduled_time ? task.scheduled_time.slice(0, 5) : null,
      estimated_duration_minutes: task.estimated_duration_minutes || 25,
      priority: task.priority || normalizedGeneratedTasks.length + idx + 1,
      status: 'pending',
      alarm_enabled: task.alarm_enabled ?? false,
      is_locked: true,
      source_type: task.source_type || 'iur_slot',
      customer_id: task.customer_id || null,
      action_items: [],
    }));

    return [...normalizedGeneratedTasks, ...normalizedIURTasks].sort((a, b) => {
      const timeA = a.scheduled_time || '99:99';
      const timeB = b.scheduled_time || '99:99';
      return timeA.localeCompare(timeB) || a.priority - b.priority;
    });
  };

  const upsertAIPlanWithTasks = async ({
    userId,
    createdBy,
    planDate,
    crmName,
    generatedTasks,
  }: {
    userId: string;
    createdBy: string;
    planDate: string;
    crmName: string | null;
    generatedTasks: any[];
  }) => {
    const persistedTasks = await buildPersistedAIPlanTasks(userId, generatedTasks, planDate);

    const { data: existingPlan } = await supabase
      .from('daily_game_plans')
      .select('*')
      .eq('user_id', userId)
      .eq('plan_date', planDate)
      .single();

    const planPayload = {
      ai_generated: true,
      target_user_crm_name: crmName,
      plan_rules: { poolDistributions: [] },
      generated_tasks: persistedTasks,
      updated_at: new Date().toISOString(),
      status: 'active'
    };

    let planId: string;

    if (existingPlan) {
      planId = existingPlan.id;

      const { data: updatedPlan, error: updatePlanError } = await supabase
        .from('daily_game_plans')
        .update(planPayload)
        .eq('id', planId)
        .select()
        .single();

      if (updatePlanError) throw updatePlanError;

      const { error: deleteTasksError } = await supabase
        .from('game_plan_tasks')
        .delete()
        .eq('plan_id', planId);

      if (deleteTasksError) throw deleteTasksError;

      await supabase.from('daily_game_plan_history').insert({
        plan_id: planId,
        task_id: null,
        user_id: userId,
        event_type: 'update',
        before_state: existingPlan,
        after_state: updatedPlan,
        changed_by: createdBy,
      });
    } else {
      const { data: newPlan, error: planError } = await supabase
        .from('daily_game_plans')
        .insert({
          user_id: userId,
          created_by: createdBy,
          plan_date: planDate,
          ...planPayload,
        })
        .select()
        .single();

      if (planError) throw planError;
      planId = newPlan.id;

      await supabase.from('daily_game_plan_history').insert({
        plan_id: planId,
        task_id: null,
        user_id: userId,
        event_type: 'create',
        before_state: null,
        after_state: newPlan,
        changed_by: createdBy,
      });
    }

    if (persistedTasks.length > 0) {
      const { error: tasksError } = await supabase
        .from('game_plan_tasks')
        .insert(
          persistedTasks.map(task => ({
            ...task,
            plan_id: planId,
            user_id: userId,
          }))
        );

      if (tasksError) throw tasksError;
    }

    return { planId, persistedTasks };
  };

  const handleAIPlanGenerated = async (generatedTasks: any[]) => {
    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (!authUser) return;

    setIsGenerating(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const effectiveUserId = targetUserId || authUser.id;
      const effectiveCrmName = targetCrmName || profile?.crm_name || null;

      await upsertAIPlanWithTasks({
        userId: effectiveUserId,
        createdBy: authUser.id,
        planDate: today,
        crmName: effectiveCrmName,
        generatedTasks,
      });

      setPlanExists(true);
      fetchTodaysPlan();
      if (activeTab === 'team-plans') fetchTeamPlans();
      toast.success('AI plan saved successfully!');
    } catch (error: any) {
      console.error('Error saving AI plan:', error);
      toast.error(error.message || 'Failed to save plan');
    } finally {
      setIsGenerating(false);
    }
  };

  // Team AI plan generated handler
  const handleTeamAIPlanGenerated = async (generatedTasks: any[]) => {
    if (!teamAITarget) return;

    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (!authUser) return;

    try {
      const today = new Date().toISOString().split('T')[0];

      await upsertAIPlanWithTasks({
        userId: teamAITarget.userId,
        createdBy: authUser.id,
        planDate: today,
        crmName: teamAITarget.crmName,
        generatedTasks,
      });

      toast.success(`AI plan created for ${teamAITarget.name}!`);
      fetchTeamPlans();
      setTeamAITarget(null);
      setShowTeamAIChat(false);
    } catch (error: any) {
      console.error('Error saving team AI plan:', error);
      toast.error(error.message || 'Failed to save plan');
    }
  };

  // Add single task (for agents and all roles)
  const handleAddTask = async () => {
    if (!addTaskTitle.trim()) {
      toast.error('Task title is required');
      return;
    }

    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (!authUser) return;

    setAddTaskSaving(true);
    try {
      const today = new Date().toISOString().split('T')[0];

      // Find or create plan
      let planId: string;
      const { data: existingPlan } = await supabase
        .from('daily_game_plans')
        .select('id')
        .eq('user_id', authUser.id)
        .eq('plan_date', today)
        .single();

      if (existingPlan) {
        planId = existingPlan.id;
      } else {
        const { data: newPlan, error: planError } = await supabase
          .from('daily_game_plans')
          .insert({
            user_id: authUser.id,
            created_by: authUser.id,
            plan_date: today,
            plan_rules: { poolDistributions: [] },
            status: 'active'
          })
          .select()
          .single();

        if (planError) throw planError;
        planId = newPlan.id;

        await supabase.from('daily_game_plan_history').insert({
          plan_id: planId,
          task_id: null,
          user_id: authUser.id,
          event_type: 'create',
          before_state: null,
          after_state: newPlan,
          changed_by: authUser.id,
        });
      }

      const { error: taskError } = await supabase
        .from('game_plan_tasks')
        .insert({
          plan_id: planId,
          user_id: authUser.id,
          title: addTaskTitle.trim(),
          description: addTaskDesc.trim() || '',
          task_type: addTaskType,
          scheduled_time: addTaskTime,
          estimated_duration_minutes: addTaskDuration,
          priority: tasks.length + 1,
          status: 'pending',
          alarm_enabled: true,
          source_type: 'manual'
        });

      if (taskError) throw taskError;

      toast.success('Task added!');
      setShowAddTaskDialog(false);
      setAddTaskTitle('');
      setAddTaskDesc('');
      setAddTaskType('manual');
      setAddTaskTime('09:00');
      setAddTaskDuration(30);
      setPlanExists(true);
      fetchTodaysPlan();
      logAction('form_submit', `Added task: ${addTaskTitle}`, 'task');
    } catch (error: any) {
      console.error('Error adding task:', error);
      toast.error(error.message || 'Failed to add task');
    } finally {
      setAddTaskSaving(false);
    }
  };

  const handleTaskComplete = async (taskId: string) => {
    try {
      const task = tasks.find(t => t.id === taskId);
      const { error } = await supabase
        .from('game_plan_tasks')
        .update({ 
          status: 'completed',
          completed_at: new Date().toISOString(),
          actual_end_time: new Date().toISOString(),
          is_overdue: task?.is_overdue || false
        })
        .eq('id', taskId);

      if (error) throw error;

      // If this is a follow-up task, also mark the follow_up_schedule as completed
      if (task?.source_type === 'follow_up' && task?.customer_id) {
        const today = new Date().toISOString().split('T')[0];
        await supabase
          .from('follow_up_schedules')
          .update({ status: 'completed' as any })
          .eq('customer_id', task.customer_id)
          .eq('scheduled_date', today)
          .eq('status', 'pending');
      }

      setTasks(prev => prev.map(t => 
        t.id === taskId ? { ...t, status: 'completed' } : t
      ));
      toast.success('Task completed!');
      logAction('status_change', `Completed task: ${task?.title || taskId}`, 'task', taskId);
    } catch (error) {
      console.error('Error completing task:', error);
    }
  };

  const handleTaskStart = async (taskId: string) => {
    try {
      const { error } = await supabase
        .from('game_plan_tasks')
        .update({ 
          status: 'in_progress',
          actual_start_time: new Date().toISOString()
        })
        .eq('id', taskId);

      if (error) throw error;

      setTasks(prev => prev.map(t => 
        t.id === taskId ? { ...t, status: 'in_progress', actual_start_time: new Date().toISOString() } : t
      ));
      toast.success('Task started!');
      const task = tasks.find(t => t.id === taskId);
      logAction('status_change', `Started task: ${task?.title || taskId}`, 'task', taskId);
    } catch (error) {
      console.error('Error starting task:', error);
    }
  };

  const toggleActionItems = (taskId: string) => {
    setExpandedActionItems(prev => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const toggleTeamMemberExpand = (userId: string) => {
    setTeamPlans(prev => prev.map(p =>
      p.userId === userId ? { ...p, expanded: !p.expanded } : p
    ));
  };

  const completedCount = tasks.filter(t => t.status === 'completed').length;
  const progressPercent = tasks.length > 0 ? (completedCount / tasks.length) * 100 : 0;
  const overdueCount = tasks.filter(t => t.is_overdue && t.status !== 'completed').length;

  const formatTime = (time: string | null) => {
    if (!time) return null;
    if (time.includes('T')) {
      return format(new Date(time), 'h:mm a');
    }
    const [hours, minutes] = time.split(':');
    const date = new Date();
    date.setHours(parseInt(hours), parseInt(minutes));
    return format(date, 'h:mm a');
  };

  const filteredTeamPlans = teamSearch
    ? teamPlans.filter(m => 
        m.name.toLowerCase().includes(teamSearch.toLowerCase()) ||
        m.crmName.toLowerCase().includes(teamSearch.toLowerCase())
      )
    : teamPlans;

  const getHistoryChanges = (entry: PlanHistoryEntry) => {
    const before = entry.before_state || {};
    const after = entry.after_state || {};
    const changes: Array<{ field: string; from: any; to: any }> = [];

    if (!entry.task_id) {
      if (before.status !== after.status) {
        changes.push({ field: 'status', from: before.status, to: after.status });
      }
      return changes;
    }

    ['title', 'scheduled_time', 'status', 'priority'].forEach((field) => {
      if (before[field] !== after[field]) {
        changes.push({ field, from: before[field], to: after[field] });
      }
    });

    return changes;
  };

  const formatHistoryValue = (field: string, value: any) => {
    if (value === null || value === undefined || value === '') return '—';
    if (field === 'scheduled_time' && typeof value === 'string') {
      return formatTime(value) || value;
    }
    return String(value);
  };

  const renderTaskCard = (task: Task, readonly: boolean = false) => {
    // Permission logic for edit/delete buttons
    const isOwnTask = !readonly; // readonly=false means it's the user's own plan
    const isManualOrOwnTask = task.source_type !== 'published' && !task.is_locked;
    const canEditThis = task.status !== 'completed' && (
      (isOwnTask && isManualOrOwnTask) || isManagement
    );
    const canDeleteThis = (isOwnTask && isManualOrOwnTask) || isManagement;

    return (
      <Card 
        key={task.id} 
        className={`${task.status === 'completed' ? 'opacity-60' : ''} ${task.is_overdue && task.status !== 'completed' ? 'border-destructive/50' : ''}`}
      >
        <CardContent className="flex items-center gap-4 py-4">
          {!readonly && (
            <Checkbox
              checked={task.status === 'completed'}
              onCheckedChange={() => task.status !== 'completed' && handleTaskComplete(task.id)}
              disabled={task.status === 'completed'}
            />
          )}
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`font-medium ${task.status === 'completed' ? 'line-through' : ''}`}>
                {task.title}
              </span>
              <Badge variant="outline" className={taskTypeColors[task.task_type] || ''}>
                {task.task_type.replace(/_/g, ' ')}
              </Badge>
              {task.is_locked && (
                <Badge variant="secondary" className="text-xs gap-1">
                  <Lock className="h-3 w-3" />
                  Booked
                </Badge>
              )}
              {task.source_type === 'published' && (
                <Badge variant="secondary" className="text-xs">Published</Badge>
              )}
              {task.alarm_enabled && (
                <Bell className="h-4 w-4 text-yellow-500" />
              )}
              {task.is_overdue && task.status !== 'completed' && (
                <Badge variant="destructive" className="text-xs">
                  <AlertCircle className="mr-1 h-3 w-3" />
                  Overdue
                </Badge>
              )}
              {task.is_past_due && !task.is_overdue && task.status !== 'completed' && (
                <Badge className="text-xs bg-yellow-500/15 text-yellow-700 dark:text-yellow-300 border-yellow-500/30">
                  <AlertCircle className="mr-1 h-3 w-3" />
                  Past Due
                </Badge>
              )}
            </div>
            {task.description && (
              <p className="text-sm text-muted-foreground mt-1 whitespace-pre-line line-clamp-3">{task.description}</p>
            )}
            {task.action_items && task.action_items.length > 0 && (
              <div className="mt-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs h-6 px-2"
                  onClick={() => toggleActionItems(task.id)}
                >
                  {expandedActionItems.has(task.id) ? <ChevronDown className="h-3 w-3 mr-1" /> : <ChevronRight className="h-3 w-3 mr-1" />}
                  {task.action_items.length} student{task.action_items.length !== 1 ? 's' : ''}
                </Button>
                {expandedActionItems.has(task.id) && (
                  <div className="mt-1 ml-2 space-y-1 text-xs text-muted-foreground border-l-2 border-muted pl-3">
                    {task.action_items.map((item: any, idx: number) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="font-medium">{item.student_name}</span>
                        <span className="text-muted-foreground/60">({item.student_id})</span>
                        {item.student_level && <Badge variant="outline" className="text-[10px] h-4">{item.student_level}</Badge>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
              {task.scheduled_time && (() => {
                const [sh, sm] = task.scheduled_time!.split(':');
                const endDate = new Date();
                endDate.setHours(parseInt(sh), parseInt(sm));
                endDate.setMinutes(endDate.getMinutes() + (task.estimated_duration_minutes || 30));
                const endTimeStr = format(endDate, 'h:mm a');
                return (
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatTime(task.scheduled_time)} – {endTimeStr}
                  </span>
                );
              })()}
              {!task.scheduled_time && (
                <span className="flex items-center gap-1">
                  <Timer className="h-3 w-3" />
                  {task.estimated_duration_minutes} min
                </span>
              )}
              {task.actual_start_time && (
                <span className="text-blue-500">Started {format(new Date(task.actual_start_time), 'h:mm a')}</span>
              )}
            </div>
            {!task.id.startsWith('fu-') && !task.id.startsWith('rfu-') && (
              <TaskComments taskId={task.id} />
            )}
          </div>
          <div className="flex items-center gap-1">
            {!readonly && (
              <>
                {task.status === 'pending' && task.pool_category && (
                  <Badge variant="secondary">Pool {task.pool_category}</Badge>
                )}
                {task.status === 'pending' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleTaskStart(task.id)}
                  >
                    <Play className="h-3 w-3 mr-1" />
                    Start
                  </Button>
                )}
                {task.status === 'in_progress' && (
                  <Badge className="bg-blue-500">In Progress</Badge>
                )}
              </>
            )}
            {/* Edit button */}
            {canEditThis && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={(e) => {
                  e.stopPropagation();
                  setEditingTask(task);
                  setShowEditDialog(true);
                }}
                title="Edit task"
              >
                <Pencil className="h-3.5 w-3.5" />
              </Button>
            )}
            {/* Delete button */}
            {canDeleteThis && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-destructive hover:text-destructive"
                onClick={(e) => {
                  e.stopPropagation();
                  setDeletingTask({ id: task.id, title: task.title });
                  setShowDeleteConfirm(true);
                }}
                title="Delete task"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">{pageTitle}</h1>
          <p className="text-muted-foreground">
            {isBasicAgent ? 'Your daily tasks and workflow' : 'AI-powered schedule and task planning'}
          </p>
        </div>
        <div className="flex gap-2">
          {canPublish && (
            <Button variant="outline" onClick={() => setShowPublishDialog(true)}>
              <Users className="mr-2 h-4 w-4" />
              Publish to Team
            </Button>
          )}
          {canGeneratePlans && (
            <>
              <Button variant="outline" onClick={() => { setTargetUserId(null); setTargetCrmName(null); setShowAIChat(true); }}>
                <Sparkles className="mr-2 h-4 w-4" />
                AI Generate
              </Button>
              <Dialog open={showManualDialog} onOpenChange={setShowManualDialog}>
                <DialogTrigger asChild>
                  <Button variant="outline">
                    <Plus className="mr-2 h-4 w-4" />
                    Manual Plan
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg">
                  <DialogHeader>
                    <DialogTitle>Generate Daily Game Plan</DialogTitle>
                    <DialogDescription>
                      Configure lead pool distribution and add manual tasks
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <TargetUserSelector
                      selectedUserId={targetUserId}
                      onUserSelect={(userId, crmName) => {
                        setTargetUserId(userId);
                        setTargetCrmName(crmName);
                      }}
                    />

                    <div className="space-y-3">
                      <Label>Lead Pool Distribution</Label>
                      {pools.map((pool, idx) => (
                        <div key={pool.pool} className="flex items-center gap-3">
                          <span className="text-sm w-40">{pool.label}</span>
                          <Input
                            type="number"
                            min="0"
                            max="100"
                            value={pool.percentage}
                            onChange={(e) => {
                              const newPools = [...pools];
                              newPools[idx].percentage = parseInt(e.target.value) || 0;
                              setPools(newPools);
                            }}
                            className="w-20"
                          />
                          <span className="text-sm text-muted-foreground">%</span>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <Label>Add Manual Task (Optional)</Label>
                      <Input
                        placeholder="Task title"
                        value={manualTaskTitle}
                        onChange={(e) => setManualTaskTitle(e.target.value)}
                      />
                      <Textarea
                        placeholder="Task description"
                        value={manualTaskDesc}
                        onChange={(e) => setManualTaskDesc(e.target.value)}
                      />
                      <div className="flex gap-2">
                        <div className="flex-1">
                          <Label className="text-xs">Scheduled Time</Label>
                          <Input
                            type="time"
                            value={manualTaskTime}
                            onChange={(e) => setManualTaskTime(e.target.value)}
                          />
                        </div>
                        <div className="flex-1">
                          <Label className="text-xs">Duration (min)</Label>
                          <Input
                            type="number"
                            min="5"
                            max="480"
                            value={manualTaskDuration}
                            onChange={(e) => setManualTaskDuration(parseInt(e.target.value) || 30)}
                          />
                        </div>
                      </div>
                    </div>

                    <Button 
                      onClick={handleGeneratePlan} 
                      className="w-full"
                      disabled={isGenerating}
                    >
                      {isGenerating ? 'Generating...' : 'Generate Game Plan'}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </>
          )}
          {/* Add Task button - available for ALL roles */}
          <Dialog open={showAddTaskDialog} onOpenChange={setShowAddTaskDialog}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Task
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Task</DialogTitle>
                <DialogDescription>Add a new task to your daily plan</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div>
                  <Label>Title</Label>
                  <Input
                    placeholder="Task title"
                    value={addTaskTitle}
                    onChange={(e) => setAddTaskTitle(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Description (optional)</Label>
                  <Textarea
                    placeholder="Brief description"
                    value={addTaskDesc}
                    onChange={(e) => setAddTaskDesc(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Task Type</Label>
                  <Select value={addTaskType} onValueChange={setAddTaskType}>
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
                      value={addTaskTime}
                      onChange={(e) => setAddTaskTime(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label>Duration (min)</Label>
                    <Input
                      type="number"
                      min="5"
                      max="480"
                      value={addTaskDuration}
                      onChange={(e) => setAddTaskDuration(parseInt(e.target.value) || 30)}
                    />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowAddTaskDialog(false)}>Cancel</Button>
                <Button onClick={handleAddTask} disabled={addTaskSaving}>
                  {addTaskSaving ? 'Saving...' : 'Add Task'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* AI Planner Chat for self */}
      <AIPlannerChat
        open={showAIChat}
        onOpenChange={setShowAIChat}
        onPlanGenerated={handleAIPlanGenerated}
      />

      {/* AI Planner Chat for team member */}
      <AIPlannerChat
        open={showTeamAIChat}
        onOpenChange={(open) => {
          setShowTeamAIChat(open);
          if (!open) setTeamAITarget(null);
        }}
        onPlanGenerated={handleTeamAIPlanGenerated}
      />

      {/* Team Plan Publisher */}
      <TeamPlanPublisher
        open={showPublishDialog}
        onOpenChange={setShowPublishDialog}
        onPublished={() => {
          if (activeTab === 'team-plans') fetchTeamPlans();
        }}
      />

      {/* Quick Plan Dialog */}
      <QuickPlanDialog
        open={showQuickPlanDialog}
        onOpenChange={setShowQuickPlanDialog}
        targetUser={quickPlanTarget}
        onPlanCreated={() => {
          fetchTeamPlans();
        }}
      />

      {/* Edit Task Dialog */}
      <EditTaskDialog
        open={showEditDialog}
        onOpenChange={setShowEditDialog}
        task={editingTask}
        onSaved={() => {
          fetchTodaysPlan();
          if (activeTab === 'team-plans') fetchTeamPlans();
        }}
      />

      {/* Delete Task Confirmation */}
      <DeleteTaskDialog
        open={showDeleteConfirm}
        onOpenChange={setShowDeleteConfirm}
        taskId={deletingTask?.id || null}
        taskTitle={deletingTask?.title || ''}
        onDeleted={() => {
          fetchTodaysPlan();
          if (activeTab === 'team-plans') fetchTeamPlans();
        }}
      />

      {/* Delete Entire Plan Confirmation */}
      <DeletePlanDialog
        open={showDeletePlanConfirm}
        onOpenChange={setShowDeletePlanConfirm}
        planId={deletingPlan?.planId || null}
        memberName={deletingPlan?.memberName || ''}
        onDeleted={() => {
          fetchTeamPlans();
        }}
      />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today's Tasks</CardTitle>
            <CheckSquare className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{tasks.length}</div>
            <p className="text-xs text-muted-foreground">Total scheduled</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <Play className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completedCount}</div>
            <p className="text-xs text-muted-foreground">Tasks done</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overdue</CardTitle>
            <AlertCircle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{overdueCount}</div>
            <p className="text-xs text-muted-foreground">Need attention</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Progress</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{Math.round(progressPercent)}%</div>
            <Progress value={progressPercent} className="mt-2" />
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="my-plan">
            {isBasicAgent ? 'My Daily Workflow' : 'My Game Plan'}
          </TabsTrigger>
          {canViewTeamPlans && <TabsTrigger value="team-plans">Team Plans</TabsTrigger>}
          <TabsTrigger value="calendar">
            <CalendarDays className="h-4 w-4 mr-1" />
            Calendar
          </TabsTrigger>
          <TabsTrigger value="plan-history">
            <Clock className="h-4 w-4 mr-1" />
            Plan History
          </TabsTrigger>
        </TabsList>

        {/* MY PLAN TAB */}
        <TabsContent value="my-plan" className="space-y-4">
          {tasks.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <CalendarIcon className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Tasks for Today</h3>
                <p className="text-muted-foreground text-center mb-4 max-w-md">
                  {isBasicAgent 
                    ? "Your team leader can publish a plan for you, or you can add your own tasks."
                    : "Use 'AI Generate' for natural language, 'Manual Plan' for detailed configuration, or add individual tasks."}
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setShowAddTaskDialog(true)}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add My Own Task
                  </Button>
                  {canGeneratePlans && (
                    <>
                      <Button variant="outline" onClick={() => setShowManualDialog(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Manual Plan
                      </Button>
                      <Button onClick={() => setShowAIChat(true)}>
                        <Sparkles className="mr-2 h-4 w-4" />
                        Generate with AI
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {tasks.map((task) => renderTaskCard(task))}
            </div>
          )}

          {currentPlanId && (
            <Card>
              <CardHeader>
                <CardTitle>Plan History</CardTitle>
                <CardDescription>Chronological audit trail for this plan.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {planHistory.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No history recorded yet.</p>
                ) : (
                  planHistory.map((entry) => {
                    const changes = getHistoryChanges(entry);
                    const eventTime = format(new Date(entry.changed_at), 'HH:mm');
                    const actionLabel = entry.event_type.replace('_', ' ');

                    return (
                      <div key={entry.id} className="rounded-md border p-3 text-sm">
                        <div className="font-medium">{eventTime} · {actionLabel} · actor {entry.changed_by?.slice(0, 8) || 'system'}</div>
                        {changes.length > 0 ? (
                          <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
                            {changes.map((change, idx) => (
                              <li key={`${entry.id}-${change.field}-${idx}`}>
                                {eventTime} edited {change.field} {formatHistoryValue(change.field, change.from)} → {formatHistoryValue(change.field, change.to)}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-1 text-muted-foreground">No tracked field changes.</p>
                        )}
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* TEAM PLANS TAB */}
        {canViewTeamPlans && (
          <TabsContent value="team-plans">
            <div className="space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <h2 className="text-lg font-semibold">Team Game Plans</h2>
                  <p className="text-sm text-muted-foreground">
                    {role === 'senior_agent' ? 'Manage your small team plans' : 'View and manage your team\'s daily plans'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search team..."
                      className="pl-8 w-48"
                      value={teamSearch}
                      onChange={(e) => setTeamSearch(e.target.value)}
                    />
                  </div>
                  {canPublish && selectedTeamMembers.size > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        // Use first selected member for AI batch — in future could iterate
                        const firstId = Array.from(selectedTeamMembers)[0];
                        const member = teamPlans.find(m => m.userId === firstId);
                        if (member) {
                          setTeamAITarget({ userId: member.userId, crmName: member.crmName, name: member.name });
                          setShowTeamAIChat(true);
                        }
                      }}
                    >
                      <Sparkles className="mr-2 h-4 w-4" />
                      AI Generate ({selectedTeamMembers.size})
                    </Button>
                  )}
                  {canPublish && (
                    <Button variant="outline" size="sm" onClick={() => setShowPublishDialog(true)}>
                      <Users className="mr-2 h-4 w-4" />
                      Publish Plans
                    </Button>
                  )}
                </div>
              </div>

              {/* Select All toggle */}
              {canPublish && filteredTeamPlans.length > 0 && (
                <div className="flex items-center gap-2 px-1">
                  <Checkbox
                    checked={selectedTeamMembers.size === filteredTeamPlans.length && filteredTeamPlans.length > 0}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setSelectedTeamMembers(new Set(filteredTeamPlans.map(m => m.userId)));
                      } else {
                        setSelectedTeamMembers(new Set());
                      }
                    }}
                  />
                  <span className="text-sm text-muted-foreground">
                    {selectedTeamMembers.size > 0 ? `${selectedTeamMembers.size} selected` : 'Select All'}
                  </span>
                </div>
              )}

              {filteredTeamPlans.length === 0 ? (
                <Card>
                  <CardContent className="text-center py-8 text-muted-foreground">
                    <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>{teamSearch ? 'No matching team members found.' : 'No team members found. Plans will appear here once published.'}</p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {filteredTeamPlans.map((member) => (
                    <Card key={member.userId}>
                      <CardContent className="py-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3 flex-1">
                            {canPublish && (
                              <Checkbox
                                checked={selectedTeamMembers.has(member.userId)}
                                onCheckedChange={(checked) => {
                                  setSelectedTeamMembers(prev => {
                                    const next = new Set(prev);
                                    if (checked) next.add(member.userId);
                                    else next.delete(member.userId);
                                    return next;
                                  });
                                }}
                                onClick={(e) => e.stopPropagation()}
                              />
                            )}
                            <div
                              className="flex items-center gap-3 cursor-pointer flex-1"
                              onClick={() => toggleTeamMemberExpand(member.userId)}
                            >
                              {member.expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                              <div>
                                <span className="font-medium">{member.name}</span>
                                {member.crmName && (
                                  <Badge variant="outline" className="ml-2 text-xs">{member.crmName}</Badge>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            {member.totalTasks === 0 ? (
                              <Badge variant="secondary">No Plan</Badge>
                            ) : (
                              <>
                                <span className="text-sm text-muted-foreground">
                                  {member.completedTasks}/{member.totalTasks} done
                                </span>
                                {member.overdueTasks > 0 && (
                                  <Badge variant="destructive" className="text-xs">
                                    {member.overdueTasks} overdue
                                  </Badge>
                                )}
                                <Progress value={member.totalTasks > 0 ? (member.completedTasks / member.totalTasks) * 100 : 0} className="w-24" />
                              </>
                            )}
                            {/* Per-agent action buttons */}
                            {canPublish && (
                              <div className="flex items-center gap-1 ml-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 px-2 text-xs"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setQuickPlanTarget({ userId: member.userId, crmName: member.crmName, name: member.name });
                                    setShowQuickPlanDialog(true);
                                  }}
                                >
                                  <Plus className="h-3 w-3 mr-1" />
                                  Create Plan
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 px-2 text-xs"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setTeamAITarget({ userId: member.userId, crmName: member.crmName, name: member.name });
                                    setShowTeamAIChat(true);
                                  }}
                                >
                                  <Wand2 className="h-3 w-3 mr-1" />
                                  AI
                                </Button>
                                {member.planId && member.totalTasks > 0 && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDeletingPlan({ planId: member.planId!, memberName: member.name });
                                      setShowDeletePlanConfirm(true);
                                    }}
                                    title="Delete entire plan"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {member.expanded && member.tasks.length > 0 && (
                          <div className="mt-4 space-y-2 pl-8">
                            {member.tasks.map((task) => renderTaskCard(task, true))}
                          </div>
                        )}
                        {member.expanded && member.tasks.length === 0 && (
                          <div className="mt-4 pl-8 text-sm text-muted-foreground">
                            No tasks yet.{' '}
                            {canPublish && (
                              <Button
                                variant="link"
                                size="sm"
                                className="h-auto p-0 text-sm"
                                onClick={() => {
                                  setTeamAITarget({ userId: member.userId, crmName: member.crmName, name: member.name });
                                  setShowTeamAIChat(true);
                                }}
                              >
                                Create a plan with AI
                              </Button>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>
        )}

        {/* CALENDAR TAB */}
        <TabsContent value="calendar">
          <PlannerCalendar
            tasks={mergedCalendarTasks}
            selectedDate={calendarDate}
            onDateChange={(date) => setCalendarDate(date)}
            onTaskClick={(task) => {
              if (task.customer_id) {
                openCustomerProfile(task.customer_id);
              }
            }}
          />
        </TabsContent>

        {/* PLAN HISTORY TAB */}
        <TabsContent value="plan-history">
          <PlanHistoryTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
