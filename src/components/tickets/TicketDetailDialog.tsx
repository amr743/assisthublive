import { useState, useEffect } from 'react';
import { Eye, MessageSquare, Clock, Send, CheckCircle, UserPlus, Image } from 'lucide-react';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { toast } from 'sonner';

interface TicketRemark {
  id: string;
  remark_text: string;
  created_at: string;
  user_id: string;
  user_name?: string;
}

interface TicketDetailDialogProps {
  ticket: {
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
    screenshot_url?: string | null;
    submitter_crm_name?: string;
    assigned_to_crm_name?: string;
    customer_student_id?: string;
  };
  onUpdate: () => void;
}

export function TicketDetailDialog({ ticket, onUpdate }: TicketDetailDialogProps) {
  const { role } = useAuth();
  const [open, setOpen] = useState(false);
  const [remarks, setRemarks] = useState<TicketRemark[]>([]);
  const [newRemark, setNewRemark] = useState('');
  const [selectedStatus, setSelectedStatus] = useState(ticket.status);
  const [selectedAssignee, setSelectedAssignee] = useState(ticket.assigned_to || '');
  const [availableUsers, setAvailableUsers] = useState<{ user_id: string; name: string; crm_name: string }[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeAction, setActiveAction] = useState<'status' | 'assign' | null>(null);
  const [liveTicket, setLiveTicket] = useState(ticket);

  const isManagement = ['admin', 'business_line_manager', 'operation_manager', 'team_leader'].includes(role);
  const isSeniorOrCoach = ['senior_agent', 'coach'].includes(role);
  const canChangeStatus = isManagement || isSeniorOrCoach;
  const canAssign = isManagement || isSeniorOrCoach;

  useEffect(() => {
    setLiveTicket(ticket);
    setSelectedStatus(ticket.status);
  }, [ticket]);

  useEffect(() => {
    if (open) {
      fetchRemarks();
      if (canAssign) fetchAvailableUsers();

      // Realtime subscription for this ticket
      const channel = supabase
        .channel(`ticket_detail_${ticket.id}`)
        .on('postgres_changes', {
          event: 'UPDATE',
          schema: 'public',
          table: 'tickets',
          filter: `id=eq.${ticket.id}`,
        }, (payload) => {
          setLiveTicket(prev => ({ ...prev, ...payload.new }));
          setSelectedStatus(payload.new.status);
        })
        .subscribe();

      return () => { supabase.removeChannel(channel); };
    }
  }, [open]);

  const fetchRemarks = async () => {
    const { data, error } = await supabase
      .from('ticket_remarks')
      .select('*')
      .eq('ticket_id', ticket.id)
      .order('created_at', { ascending: false });

    if (!error && data) {
      const userIds = [...new Set(data.map(r => r.user_id))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, name')
        .in('user_id', userIds);

      setRemarks(data.map(r => ({
        ...r,
        user_name: profiles?.find(p => p.user_id === r.user_id)?.name || 'Unknown'
      })));
    }
  };

  const fetchAvailableUsers = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('user_id, name, crm_name')
      .eq('is_active', true)
      .order('name');
    if (data) setAvailableUsers(data.filter(u => u.crm_name));
  };

  const handleAddRemark = async () => {
    if (!newRemark.trim()) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    setIsLoading(true);
    const { error } = await supabase
      .from('ticket_remarks')
      .insert({ ticket_id: ticket.id, user_id: user.id, remark_text: newRemark.trim() });

    if (error) toast.error('Failed to add remark');
    else { toast.success('Remark added'); setNewRemark(''); fetchRemarks(); }
    setIsLoading(false);
  };

  const handleStatusChange = async () => {
    if (selectedStatus === liveTicket.status) return;
    setIsLoading(true);
    const { error } = await supabase
      .from('tickets')
      .update({ status: selectedStatus as 'open' | 'in_progress' | 'resolved' | 'closed' })
      .eq('id', ticket.id);

    if (error) toast.error('Failed to update status');
    else { toast.success('Status updated'); onUpdate(); setActiveAction(null); }
    setIsLoading(false);
  };

  const handleAssign = async () => {
    if (!selectedAssignee) return;
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    setIsLoading(true);
    const { error } = await supabase
      .from('tickets')
      .update({ assigned_to: selectedAssignee, assigned_by: user.id, assigned_at: new Date().toISOString() })
      .eq('id', ticket.id);

    if (error) toast.error('Failed to assign ticket');
    else { toast.success('Ticket assigned'); onUpdate(); setActiveAction(null); }
    setIsLoading(false);
  };

  const statusColors: Record<string, string> = {
    open: 'bg-warning/10 text-warning border-warning/20',
    in_progress: 'bg-secondary/10 text-secondary border-secondary/20',
    resolved: 'bg-success/10 text-success border-success/20',
    closed: 'bg-muted text-muted-foreground border-muted',
  };

  const priorityColors: Record<string, string> = {
    low: 'bg-muted text-muted-foreground',
    medium: 'bg-warning/10 text-warning',
    high: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
    urgent: 'bg-destructive/10 text-destructive',
  };

  const typeLabels: Record<string, string> = {
    escalation: 'Escalation',
    agent_request: 'Agent Request',
    customer_request: 'Customer Request',
    department_consultation: 'Dept. Consultation',
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Eye className="mr-1 h-3 w-3" /> View
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="truncate">{liveTicket.subject}</span>
            <Badge variant="outline" className={priorityColors[liveTicket.priority]}>{liveTicket.priority}</Badge>
          </DialogTitle>
          <DialogDescription>
            {typeLabels[liveTicket.ticket_type]} • Created {format(new Date(liveTicket.created_at), 'MMM d, yyyy h:mm a')}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh] pr-4">
          <div className="space-y-4">
            {/* Status & Assignment Info */}
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Status:</span>
                <Badge variant="outline" className={statusColors[liveTicket.status]}>
                  {liveTicket.status.replace('_', ' ')}
                </Badge>
              </div>
              {ticket.submitter_crm_name && (
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Submitted by:</span>
                  <Badge variant="outline">{ticket.submitter_crm_name}</Badge>
                </div>
              )}
              {(liveTicket.assigned_to_crm_name || ticket.assigned_to_crm_name) && (
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Assigned to:</span>
                  <Badge variant="outline" className="bg-primary/10 text-primary">
                    {liveTicket.assigned_to_crm_name || ticket.assigned_to_crm_name}
                  </Badge>
                </div>
              )}
              {ticket.customer_student_id && (
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">Customer ID:</span>
                  <Badge variant="outline">{ticket.customer_student_id}</Badge>
                </div>
              )}
            </div>

            {/* Description */}
            {liveTicket.description && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium">Description</h4>
                <p className="text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">{liveTicket.description}</p>
              </div>
            )}

            {/* Screenshot */}
            {(liveTicket.screenshot_url || ticket.screenshot_url) && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium flex items-center gap-2">
                  <Image className="h-4 w-4" /> Attached Screenshot
                </h4>
                <img
                  src={liveTicket.screenshot_url || ticket.screenshot_url || ''}
                  alt="Ticket screenshot"
                  className="w-full max-h-64 object-contain rounded-lg border bg-muted/30"
                />
              </div>
            )}

            <Separator />

            {/* Remarks */}
            <div className="space-y-3">
              <h4 className="text-sm font-medium flex items-center gap-2">
                <MessageSquare className="h-4 w-4" /> Remarks ({remarks.length})
              </h4>
              <div className="space-y-2">
                <Textarea placeholder="Add a remark..." value={newRemark} onChange={(e) => setNewRemark(e.target.value)} rows={2} />
                <Button size="sm" onClick={handleAddRemark} disabled={!newRemark.trim() || isLoading}>
                  <Send className="mr-1 h-3 w-3" /> Add Remark
                </Button>
              </div>
              <div className="space-y-2">
                {remarks.map((remark) => (
                  <div key={remark.id} className="bg-muted/30 rounded-lg p-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{remark.user_name}</span>
                      <span className="text-xs text-muted-foreground">{format(new Date(remark.created_at), 'MMM d, h:mm a')}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">{remark.remark_text}</p>
                  </div>
                ))}
                {remarks.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No remarks yet</p>}
              </div>
            </div>
          </div>
        </ScrollArea>

        <Separator />

        {/* Actions */}
        <div className="flex flex-col gap-3">
          {activeAction === 'status' && canChangeStatus && (
            <div className="flex items-center gap-2">
              <Label className="w-24">New Status:</Label>
              <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                <SelectTrigger className="flex-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>
              <Button size="sm" onClick={handleStatusChange} disabled={isLoading}>
                <CheckCircle className="mr-1 h-3 w-3" /> Save
              </Button>
            </div>
          )}
          {activeAction === 'assign' && canAssign && (
            <div className="flex items-center gap-2">
              <Label className="w-24">Assign to:</Label>
              <Select value={selectedAssignee} onValueChange={setSelectedAssignee}>
                <SelectTrigger className="flex-1"><SelectValue placeholder="Select user..." /></SelectTrigger>
                <SelectContent>
                  {availableUsers.map((u) => (
                    <SelectItem key={u.user_id} value={u.user_id}>{u.name} ({u.crm_name})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button size="sm" onClick={handleAssign} disabled={isLoading || !selectedAssignee}>
                <CheckCircle className="mr-1 h-3 w-3" /> Assign
              </Button>
            </div>
          )}
          <div className="flex gap-2">
            {canChangeStatus && (
              <Button variant={activeAction === 'status' ? 'default' : 'outline'} onClick={() => setActiveAction(activeAction === 'status' ? null : 'status')}>
                <Clock className="mr-1 h-4 w-4" /> Change Status
              </Button>
            )}
            {canAssign && (
              <Button variant={activeAction === 'assign' ? 'default' : 'outline'} onClick={() => setActiveAction(activeAction === 'assign' ? null : 'assign')}>
                <UserPlus className="mr-1 h-4 w-4" /> Assign
              </Button>
            )}
            <Button variant="secondary" onClick={() => setOpen(false)}>Close</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
