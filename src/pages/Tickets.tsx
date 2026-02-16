import { useState, useEffect } from 'react';
import { Ticket, AlertCircle, CheckCircle, Clock, Plus, Filter, Search, UserPlus, Send, Trash2, Volume2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { AssignTicketDialog } from '@/components/tickets/AssignTicketDialog';
import { TicketDetailDialog } from '@/components/tickets/TicketDetailDialog';
import { TicketScreenshotUploader } from '@/components/tickets/TicketScreenshotUploader';
import { useAuditLog } from '@/hooks/useAuditLog';

interface TicketData {
  id: string;
  subject: string;
  description: string | null;
  ticket_type: string;
  status: string;
  priority: string;
  created_at: string;
  customer_id: string | null;
  submitted_by: string;
  assigned_to: string | null;
  assigned_by: string | null;
  screenshot_url?: string | null;
  submitter_crm_name?: string;
  customer_student_id?: string;
}

export default function Tickets() {
  const { user, role, profile } = useAuth();
  const { logAction } = useAuditLog();
  const [tickets, setTickets] = useState<TicketData[]>([]);
  const [assignedTickets, setAssignedTickets] = useState<TicketData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newTicket, setNewTicket] = useState({
    subject: '',
    description: '',
    ticket_type: 'escalation',
    priority: 'medium',
    screenshot_url: '',
  });

  // Role-based access
  const isAgentOrTrainee = ['agent', 'trainee'].includes(role);
  const isSeniorOrCoach = ['senior_agent', 'coach'].includes(role);
  const isManagement = ['admin', 'business_line_manager', 'operation_manager', 'team_leader'].includes(role);
  const canAssignTickets = isManagement || isSeniorOrCoach;

  // Page title based on role
  const pageTitle = isAgentOrTrainee ? 'My Requests' : 'Tickets';
  const pageDescription = isAgentOrTrainee
    ? 'Track your escalations and requests'
    : 'Manage escalations, requests, and customer issues';

  useEffect(() => {
    fetchTickets();

    // Set up real-time subscription for ticket updates
    if (!user?.id) return;
    const channel = supabase
      .channel('tickets-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'tickets',
        },
        (payload) => {
          // Check for status changes that affect the current user (submitter gets notified)
          if (payload.eventType === 'UPDATE') {
            const updated = payload.new as any;
            const old = payload.old as any;
            // If status changed to resolved/closed and the current user is the submitter
            if (
              (updated.status === 'resolved' || updated.status === 'closed') &&
              old.status !== updated.status &&
              updated.submitted_by === user.id
            ) {
              playResolutionSound();
              toast.success(`Your ticket has been ${updated.status}!`, {
                description: updated.subject || 'A ticket you submitted has been updated.',
              });
            }
          }
          fetchTickets();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [role, user?.id]);

  const playResolutionSound = () => {
    try {
      const ctx = new AudioContext();
      // Play a pleasant ascending two-tone sound for resolution
      const playTone = (freq: number, startTime: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(freq, startTime);
        osc.type = 'sine';
        gain.gain.setValueAtTime(0.3, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        osc.start(startTime);
        osc.stop(startTime + duration);
      };
      playTone(660, ctx.currentTime, 0.2);
      playTone(880, ctx.currentTime + 0.15, 0.3);
    } catch {
      // Silent fail for browsers that block audio
    }
  };

  const playUrgentSound = () => {
    try {
      const ctx = new AudioContext();
      // Play an urgent alert sound - rapid beeps
      const playTone = (freq: number, startTime: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(freq, startTime);
        osc.type = 'square';
        gain.gain.setValueAtTime(0.25, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        osc.start(startTime);
        osc.stop(startTime + duration);
      };
      playTone(1000, ctx.currentTime, 0.15);
      playTone(1200, ctx.currentTime + 0.2, 0.15);
      playTone(1000, ctx.currentTime + 0.4, 0.15);
    } catch {
      // Silent fail
    }
  };

  const fetchTickets = async () => {
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (!currentUser) return;

      // Fetch all accessible tickets based on RLS
      const { data, error } = await supabase
        .from('tickets')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const ticketRows: TicketData[] = data || [];

      // Resolve submitter CRM names
      const submitterIds = [...new Set(ticketRows.map(t => t.submitted_by).filter(Boolean))];
      const profileMap: Record<string, string> = {};
      if (submitterIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, crm_name')
          .in('id', submitterIds);
        (profiles || []).forEach(p => { profileMap[p.id] = p.crm_name || 'Unknown'; });
      }

      // Resolve customer student IDs
      const customerIds = [...new Set(ticketRows.map(t => t.customer_id).filter(Boolean))] as string[];
      const customerMap: Record<string, string> = {};
      if (customerIds.length > 0) {
        const { data: customers } = await supabase
          .from('customers')
          .select('id, student_id')
          .in('id', customerIds);
        (customers || []).forEach(c => { customerMap[c.id] = c.student_id; });
      }

      // Enrich tickets
      const enriched = ticketRows.map(t => ({
        ...t,
        submitter_crm_name: profileMap[t.submitted_by] || undefined,
        customer_student_id: t.customer_id ? customerMap[t.customer_id] || undefined : undefined,
      }));

      // Separate own tickets and assigned tickets for seniors/coaches
      if (isSeniorOrCoach) {
        setTickets(enriched.filter(t => t.submitted_by === currentUser.id));
        setAssignedTickets(enriched.filter(t => t.assigned_to === currentUser.id));
      } else if (isAgentOrTrainee) {
        // Agents/trainees only see their own tickets
        setTickets(enriched.filter(t => t.submitted_by === currentUser.id));
      } else {
        // Management sees all tickets from their hierarchy
        setTickets(enriched);
      }
    } catch (error) {
      console.error('Error fetching tickets:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const notifyManagement = async (ticketId: string, ticketSubject: string, ticketPriority: string) => {
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (!currentUser) return;

      // Determine which management users to notify based on hierarchy
      // Get the submitter's team_id and business_unit_id
      const { data: submitterProfile } = await supabase
        .from('profiles')
        .select('team_id, business_unit_id, small_team_id, crm_name')
        .eq('user_id', currentUser.id)
        .maybeSingle();

      if (!submitterProfile) return;

      const managementUserIds: string[] = [];

      // Get team leader if exists
      if (submitterProfile.team_id) {
        const { data: team } = await supabase
          .from('teams')
          .select('leader_id')
          .eq('id', submitterProfile.team_id)
          .maybeSingle();
        if (team?.leader_id) managementUserIds.push(team.leader_id);
      }

      // Get business unit manager if exists
      if (submitterProfile.business_unit_id) {
        const { data: bu } = await supabase
          .from('business_units')
          .select('manager_id')
          .eq('id', submitterProfile.business_unit_id)
          .maybeSingle();
        if (bu?.manager_id) managementUserIds.push(bu.manager_id);
      }

      // Also notify admins and operation managers
      const { data: mgmtRoles } = await supabase
        .from('user_roles')
        .select('user_id')
        .in('role', ['admin', 'operation_manager']);
      if (mgmtRoles) {
        mgmtRoles.forEach(r => {
          if (!managementUserIds.includes(r.user_id)) {
            managementUserIds.push(r.user_id);
          }
        });
      }

      // Remove the submitter from the list
      const filteredIds = managementUserIds.filter(id => id !== currentUser.id);

      if (filteredIds.length === 0) return;

      const submitterName = submitterProfile.crm_name || profile?.name || 'A team member';
      const isUrgent = ticketPriority === 'urgent' || ticketPriority === 'critical';
      const title = isUrgent
        ? `URGENT Ticket Submitted`
        : 'New Ticket Submitted';
      const message = `${submitterName} submitted a new ${ticketPriority} ticket: "${ticketSubject}"`;

      // Insert notifications for all management users
      const notifications = filteredIds.map(userId => ({
        user_id: userId,
        title,
        message,
        type: isUrgent ? 'urgent_ticket' : 'ticket_submitted',
        source_type: 'ticket',
        source_id: ticketId,
      }));

      await supabase.from('notifications').insert(notifications);
    } catch (error) {
      console.error('Error notifying management:', error);
    }
  };

  const handleCreateTicket = async () => {
    try {
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (!currentUser) return;

      const { data: insertedTicket, error } = await supabase.from('tickets').insert({
        subject: newTicket.subject,
        description: newTicket.description,
        ticket_type: newTicket.ticket_type,
        priority: newTicket.priority as 'low' | 'medium' | 'high' | 'urgent',
        submitted_by: currentUser.id,
      }).select().single();

      if (error) throw error;

      // If screenshot was uploaded, store it as a remark with the image
      if (newTicket.screenshot_url && insertedTicket) {
        await supabase.from('ticket_remarks').insert({
          ticket_id: insertedTicket.id,
          user_id: currentUser.id,
          remark_text: `[Screenshot attached] ${newTicket.screenshot_url}`,
        });
      }

      logAction('create_ticket', `Created ticket: ${newTicket.subject}`, 'ticket', insertedTicket?.id, { type: newTicket.ticket_type, priority: newTicket.priority });
      toast.success('Ticket created successfully');

      // Notify management about the new ticket
      if (insertedTicket) {
        notifyManagement(insertedTicket.id, newTicket.subject, newTicket.priority);
      }

      setIsCreateOpen(false);
      setNewTicket({ subject: '', description: '', ticket_type: 'escalation', priority: 'medium', screenshot_url: '' });
      fetchTickets();
    } catch (error) {
      console.error('Error creating ticket:', error);
      toast.error('Failed to create ticket');
    }
  };

  const handleStatusChange = async (ticketId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('tickets')
        .update({ status: newStatus as 'open' | 'in_progress' | 'resolved' | 'closed' })
        .eq('id', ticketId);

      if (error) throw error;

      toast.success('Status updated');
      fetchTickets();
    } catch (error) {
      console.error('Error updating status:', error);
      toast.error('Failed to update status');
    }
  };

  const handleDeleteTicket = async (ticketId: string) => {
    try {
      // Soft delete by setting deleted_at
      const { error } = await supabase
        .from('tickets')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', ticketId);

      if (error) throw error;
      logAction('delete_ticket', `Deleted ticket ${ticketId.slice(0, 8)}`, 'ticket', ticketId);
      toast.success('Ticket deleted');
      fetchTickets();
    } catch (error) {
      console.error('Error deleting ticket:', error);
      toast.error('Failed to delete ticket');
    }
  };

  const canChangeStatus = (ticket: TicketData, userId: string) => {
    if (isManagement) return true;
    // Agents can only change customer_request tickets they submitted
    if (isAgentOrTrainee) {
      return ticket.ticket_type === 'customer_request' && ticket.submitted_by === userId;
    }
    // Seniors/Coaches can change tickets assigned to them
    if (isSeniorOrCoach) {
      return ticket.assigned_to === userId;
    }
    return false;
  };

  const filteredTickets = tickets.filter((ticket) => {
    const matchesSearch = ticket.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ticket.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ticket.submitter_crm_name?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = filterType === 'all' || ticket.ticket_type === filterType;
    const matchesStatus = filterStatus === 'all' || ticket.status === filterStatus;
    return matchesSearch && matchesType && matchesStatus;
  });

  const openCount = tickets.filter((t) => t.status === 'open').length;
  const inProgressCount = tickets.filter((t) => t.status === 'in_progress').length;
  const resolvedCount = tickets.filter((t) => t.status === 'resolved' || t.status === 'closed').length;
  const urgentCount = tickets.filter((t) => t.priority === 'urgent' || t.priority === 'critical').length;

  const statusColors: Record<string, string> = {
    open: 'bg-warning/10 text-warning border-warning/20',
    in_progress: 'bg-secondary/10 text-secondary border-secondary/20',
    resolved: 'bg-success/10 text-success border-success/20',
    closed: 'bg-muted text-muted-foreground border-muted',
  };

  const priorityColors: Record<string, string> = {
    low: 'bg-muted text-muted-foreground border-muted',
    medium: 'bg-warning/10 text-warning border-warning/20',
    high: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300 border-orange-200 dark:border-orange-800',
    urgent: 'bg-destructive/10 text-destructive border-destructive/20',
    critical: 'bg-destructive/10 text-destructive border-destructive/20',
  };

  const typeLabels: Record<string, string> = {
    escalation: 'Escalation',
    agent_request: 'Agent Request',
    customer_request: 'Customer Request',
    department_consultation: 'Dept. Consultation',
  };

  const renderTicketList = (ticketList: TicketData[], showAssign: boolean = false) => (
    <ScrollArea className="h-[400px]">
      <div className="space-y-3 pr-4">
        {ticketList.map((ticket) => (
          <div
            key={ticket.id}
            className={`flex items-center justify-between p-4 border rounded-xl hover:bg-muted/50 transition-colors shadow-sm ${
              (ticket.priority === 'urgent' || ticket.priority === 'critical') ? 'border-destructive/40 bg-destructive/5' : ''
            }`}
          >
            <div className="flex items-center gap-4">
              <div className="flex flex-col items-center gap-1">
                <Badge variant="outline" className={priorityColors[ticket.priority]}>
                  {ticket.priority}
                </Badge>
                {(ticket.priority === 'urgent' || ticket.priority === 'critical') && (
                  <Volume2 className="h-3 w-3 text-destructive animate-pulse" />
                )}
              </div>
              <div>
                <p className="font-medium">{ticket.subject}</p>
                <p className="text-sm text-muted-foreground">
                  {typeLabels[ticket.ticket_type] || ticket.ticket_type} • {format(new Date(ticket.created_at), 'MMM d, h:mm a')}
                </p>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  {ticket.submitter_crm_name && (
                    <Badge variant="outline" className="text-xs bg-accent/30 border-accent font-semibold">
                      CRM: {ticket.submitter_crm_name}
                    </Badge>
                  )}
                  {ticket.customer_student_id && (
                    <Badge variant="outline" className="text-xs bg-primary/10 border-primary/30 text-primary">
                      Customer: {ticket.customer_student_id}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className={statusColors[ticket.status]}>
                {ticket.status.replace('_', ' ')}
              </Badge>
              {showAssign && canAssignTickets && ticket.status === 'open' && !ticket.assigned_to && (
                <AssignTicketDialog
                  ticketId={ticket.id}
                  ticketSubject={ticket.subject}
                  onAssigned={fetchTickets}
                />
              )}
              <TicketDetailDialog ticket={ticket} onUpdate={fetchTickets} />
              {role === 'admin' && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="sm">
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete Ticket</AlertDialogTitle>
                      <AlertDialogDescription>
                        This action will soft-delete the ticket. Are you sure?
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => handleDeleteTicket(ticket.id)}>
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </div>
        ))}
      </div>
    </ScrollArea>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">{pageTitle}</h1>
          <p className="text-muted-foreground">{pageDescription}</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="shadow-sm">
              <Plus className="mr-2 h-4 w-4" />
              New {isAgentOrTrainee ? 'Request' : 'Ticket'}
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Create New {isAgentOrTrainee ? 'Request' : 'Ticket'}</DialogTitle>
              <DialogDescription>Submit a new {isAgentOrTrainee ? 'request' : 'ticket'} for escalation or support</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="type">Type</Label>
                <Select value={newTicket.ticket_type} onValueChange={(v) => setNewTicket({ ...newTicket, ticket_type: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                <SelectItem value="escalation">Escalation</SelectItem>
                    <SelectItem value="agent_request">Agent Request</SelectItem>
                    <SelectItem value="customer_request">Customer Request</SelectItem>
                    <SelectItem value="department_consultation">Department Consultation</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="subject">Subject</Label>
                <Input
                  id="subject"
                  value={newTicket.subject}
                  onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
                  placeholder="Brief description of the issue"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={newTicket.description}
                  onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
                  placeholder="Detailed explanation..."
                  rows={4}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="priority">Priority</Label>
                <Select value={newTicket.priority} onValueChange={(v) => setNewTicket({ ...newTicket, priority: v })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Screenshot (Optional)</Label>
                <TicketScreenshotUploader
                  onUpload={(url) => setNewTicket({ ...newTicket, screenshot_url: url })}
                  existingUrl={newTicket.screenshot_url || undefined}
                  onRemove={() => setNewTicket({ ...newTicket, screenshot_url: '' })}
                />
              </div>
              <Button onClick={handleCreateTicket} className="w-full" disabled={!newTicket.subject}>
                <Send className="mr-2 h-4 w-4" />
                Submit {isAgentOrTrainee ? 'Request' : 'Ticket'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Open</CardTitle>
            <AlertCircle className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{openCount}</div>
            <p className="text-xs text-muted-foreground">Needs attention</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">In Progress</CardTitle>
            <Clock className="h-4 w-4 text-secondary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{inProgressCount}</div>
            <p className="text-xs text-muted-foreground">Being worked on</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Resolved</CardTitle>
            <CheckCircle className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{resolvedCount}</div>
            <p className="text-xs text-muted-foreground">Completed</p>
          </CardContent>
        </Card>
        <Card className={`shadow-sm ${urgentCount > 0 ? 'border-destructive/40' : ''}`}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Urgent</CardTitle>
            <Volume2 className={`h-4 w-4 text-destructive ${urgentCount > 0 ? 'animate-pulse' : ''}`} />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{urgentCount}</div>
            <p className="text-xs text-muted-foreground">Needs immediate action</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <Ticket className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{tickets.length}</div>
            <p className="text-xs text-muted-foreground">All time</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Search */}
      <Card className="shadow-sm">
        <CardContent className="pt-6">
          <div className="flex gap-4 flex-wrap">
            <div className="flex-1 relative min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={`Search ${isAgentOrTrainee ? 'requests' : 'tickets'} or CRM name...`}
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-[180px]">
                <Filter className="mr-2 h-4 w-4" />
                <SelectValue placeholder="Filter by type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="escalation">Escalation</SelectItem>
                <SelectItem value="agent_request">Agent Request</SelectItem>
                <SelectItem value="customer_request">Customer Request</SelectItem>
                <SelectItem value="department_consultation">Dept. Consultation</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Ticket List - with tabs for seniors/coaches */}
      {isSeniorOrCoach ? (
        <Tabs defaultValue="my-tickets" className="space-y-4">
          <TabsList>
            <TabsTrigger value="my-tickets">My {isAgentOrTrainee ? 'Requests' : 'Tickets'}</TabsTrigger>
            <TabsTrigger value="assigned">Assigned to Me</TabsTrigger>
          </TabsList>
          <TabsContent value="my-tickets">
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle>My Submitted {isAgentOrTrainee ? 'Requests' : 'Tickets'}</CardTitle>
                <CardDescription>{filteredTickets.length} {isAgentOrTrainee ? 'requests' : 'tickets'} found</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <p className="text-muted-foreground text-center py-8">Loading...</p>
                ) : filteredTickets.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No {isAgentOrTrainee ? 'requests' : 'tickets'} found</p>
                ) : (
                  renderTicketList(filteredTickets, false)
                )}
              </CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="assigned">
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle>Tickets Assigned to Me</CardTitle>
                <CardDescription>{assignedTickets.length} tickets assigned</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <p className="text-muted-foreground text-center py-8">Loading...</p>
                ) : assignedTickets.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No assigned tickets</p>
                ) : (
                  renderTicketList(assignedTickets, false)
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      ) : (
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>{isAgentOrTrainee ? 'Request' : 'Ticket'} Queue</CardTitle>
            <CardDescription>{filteredTickets.length} {isAgentOrTrainee ? 'requests' : 'tickets'} found</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-muted-foreground text-center py-8">Loading {isAgentOrTrainee ? 'requests' : 'tickets'}...</p>
            ) : filteredTickets.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No {isAgentOrTrainee ? 'requests' : 'tickets'} found</p>
            ) : (
              renderTicketList(filteredTickets, canAssignTickets)
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
