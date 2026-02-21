import { useState, useEffect } from 'react';
import { Ticket, AlertCircle, CheckCircle, Clock, Plus, Filter, Search, Send, Trash2 } from 'lucide-react';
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
import { useAuditLog } from '@/hooks/useAuditLog';
import { TicketScreenshotUploader } from '@/components/tickets/TicketScreenshotUploader';
import { createTicketFormSchema, ticketTypeLabels, type TicketFormValues } from '@/lib/ticketForm';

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
  submitter_crm_name?: string;
  customer_student_id?: string;
  screenshot_url?: string | null;
}

interface CustomerOption {
  id: string;
  student_id: string;
  name: string;
}

export default function Tickets() {
  const { role } = useAuth();
  const { logAction } = useAuditLog();
  const [tickets, setTickets] = useState<TicketData[]>([]);
  const [assignedTickets, setAssignedTickets] = useState<TicketData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [customerOptions, setCustomerOptions] = useState<CustomerOption[]>([]);
  const [newTicket, setNewTicket] = useState<TicketFormValues>({
    subject: '',
    description: '',
    ticket_type: 'escalation',
    priority: 'medium',
    customer_id: null,
    customer_reference: '',
    screenshot_url: undefined,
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
    fetchCustomers();
  }, [role]);

  const fetchCustomers = async () => {
    const { data, error } = await supabase
      .from('customers')
      .select('id, student_id, name')
      .order('student_id', { ascending: true })
      .limit(200);

    if (error) {
      console.error('Error fetching customers:', error);
      return;
    }

    setCustomerOptions(data || []);
  };

  const fetchTickets = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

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
        setTickets(enriched.filter(t => t.submitted_by === user.id));
        setAssignedTickets(enriched.filter(t => t.assigned_to === user.id));
      } else {
        setTickets(enriched);
      }
    } catch (error) {
      console.error('Error fetching tickets:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateTicket = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const parsed = createTicketFormSchema(true).safeParse(newTicket);
      if (!parsed.success) {
        toast.error(parsed.error.issues[0]?.message || 'Please fill required fields');
        return;
      }

      let resolvedCustomerId = parsed.data.customer_id || null;
      if (!resolvedCustomerId && parsed.data.customer_reference) {
        const { data: matchedCustomer, error: customerError } = await supabase
          .from('customers')
          .select('id')
          .eq('student_id', parsed.data.customer_reference)
          .maybeSingle();

        if (customerError) throw customerError;
        if (!matchedCustomer) {
          toast.error('Customer reference was not found');
          return;
        }

        resolvedCustomerId = matchedCustomer.id;
      }

      const { error } = await supabase.from('tickets').insert({
        subject: parsed.data.subject,
        description: parsed.data.description,
        ticket_type: parsed.data.ticket_type,
        priority: parsed.data.priority,
        customer_id: resolvedCustomerId,
        screenshot_url: parsed.data.screenshot_url || null,
        submitted_by: user.id,
      });

      if (error) throw error;

      logAction('create_ticket', `Created ticket: ${parsed.data.subject}`, 'ticket', undefined, { type: parsed.data.ticket_type, priority: parsed.data.priority });
      toast.success('Ticket created successfully');
      setIsCreateOpen(false);
      setNewTicket({
        subject: '',
        description: '',
        ticket_type: 'escalation',
        priority: 'medium',
        customer_id: null,
        customer_reference: '',
        screenshot_url: undefined,
      });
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
      ticket.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = filterType === 'all' || ticket.ticket_type === filterType;
    return matchesSearch && matchesType;
  });

  const openCount = tickets.filter((t) => t.status === 'open').length;
  const inProgressCount = tickets.filter((t) => t.status === 'in_progress').length;
  const resolvedCount = tickets.filter((t) => t.status === 'resolved' || t.status === 'closed').length;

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
  };

  const typeLabels: Record<string, string> = ticketTypeLabels;

  const renderTicketList = (ticketList: TicketData[], showAssign: boolean = false) => (
    <ScrollArea className="h-[400px]">
      <div className="space-y-3 pr-4">
        {ticketList.map((ticket) => (
          <div
            key={ticket.id}
            className="flex items-center justify-between p-4 border rounded-xl hover:bg-muted/50 transition-colors shadow-sm"
          >
            <div className="flex items-center gap-4">
              <Badge variant="outline" className={priorityColors[ticket.priority]}>
                {ticket.priority}
              </Badge>
              <div>
                <p className="font-medium">{ticket.subject}</p>
                <p className="text-sm text-muted-foreground">
                  {typeLabels[ticket.ticket_type] || ticket.ticket_type} • {format(new Date(ticket.created_at), 'MMM d, h:mm a')}
                </p>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  {ticket.submitter_crm_name && (
                    <Badge variant="outline" className="text-xs bg-accent/30 border-accent">
                      Submitted by: {ticket.submitter_crm_name}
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
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New {isAgentOrTrainee ? 'Request' : 'Ticket'}</DialogTitle>
              <DialogDescription>Submit a new {isAgentOrTrainee ? 'request' : 'ticket'} for escalation or support</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="type">Type</Label>
                <Select value={newTicket.ticket_type} onValueChange={(v) => setNewTicket({ ...newTicket, ticket_type: v as TicketFormValues['ticket_type'] })}>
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
                <Label htmlFor="customer">Select Customer</Label>
                <Select
                  value={newTicket.customer_id || 'none'}
                  onValueChange={(v) => setNewTicket({ ...newTicket, customer_id: v === 'none' ? null : v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select existing customer" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {customerOptions.map((customer) => (
                      <SelectItem key={customer.id} value={customer.id}>
                        {customer.student_id} {customer.name ? `- ${customer.name}` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="customerReference">Customer Reference (Student ID)</Label>
                <Input
                  id="customerReference"
                  value={newTicket.customer_reference || ''}
                  onChange={(e) => setNewTicket({ ...newTicket, customer_reference: e.target.value })}
                  placeholder="Enter student ID if not selected above"
                />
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
                <Label>Screenshot (Optional)</Label>
                <TicketScreenshotUploader
                  onUpload={(url) => setNewTicket({ ...newTicket, screenshot_url: url })}
                  existingUrl={newTicket.screenshot_url}
                  onRemove={() => setNewTicket({ ...newTicket, screenshot_url: undefined })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="priority">Priority</Label>
                <Select value={newTicket.priority} onValueChange={(v) => setNewTicket({ ...newTicket, priority: v as TicketFormValues['priority'] })}>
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
              <Button onClick={handleCreateTicket} className="w-full">
                <Send className="mr-2 h-4 w-4" />
                Submit {isAgentOrTrainee ? 'Request' : 'Ticket'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-4">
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
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={`Search ${isAgentOrTrainee ? 'requests' : 'tickets'}...`}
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
