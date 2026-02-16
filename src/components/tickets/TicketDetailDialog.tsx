import { useState, useEffect } from 'react';
import { Eye, MessageSquare, Clock, User, Send, CheckCircle, UserPlus, Image, FileText, AlertTriangle } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Card } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { TicketScreenshotUploader } from './TicketScreenshotUploader';

interface TicketRemark {
  id: string;
  remark_text: string;
  created_at: string;
  user_id: string;
  user_name?: string;
  user_crm_name?: string;
}

interface SubmitterTicket {
  id: string;
  subject: string;
  status: string;
  priority: string;
  created_at: string;
  ticket_type: string;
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
    submitter_crm_name?: string;
  };
  onUpdate: () => void;
}

export function TicketDetailDialog({ ticket, onUpdate }: TicketDetailDialogProps) {
  const { user, role } = useAuth();
  const [open, setOpen] = useState(false);
  const [remarks, setRemarks] = useState<TicketRemark[]>([]);
  const [newRemark, setNewRemark] = useState('');
  const [remarkScreenshotUrl, setRemarkScreenshotUrl] = useState('');
  const [selectedStatus, setSelectedStatus] = useState(ticket.status);
  const [selectedAssignee, setSelectedAssignee] = useState(ticket.assigned_to || '');
  const [availableUsers, setAvailableUsers] = useState<{ user_id: string; name: string; crm_name: string }[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeAction, setActiveAction] = useState<'status' | 'assign' | null>(null);
  const [submitterProfile, setSubmitterProfile] = useState<{ name: string; crm_name: string | null; position: string | null } | null>(null);
  const [submitterTickets, setSubmitterTickets] = useState<SubmitterTicket[]>([]);
  const [ticketImages, setTicketImages] = useState<string[]>([]);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const isManagement = ['admin', 'business_line_manager', 'operation_manager', 'team_leader'].includes(role);
  const isSeniorOrCoach = ['senior_agent', 'coach'].includes(role);
  const isAgentOrTrainee = ['agent', 'trainee'].includes(role);
  const canChangeStatus = isManagement || isSeniorOrCoach;
  const canAssign = isManagement || isSeniorOrCoach;

  useEffect(() => {
    if (open) {
      fetchRemarks();
      fetchSubmitterProfile();
      fetchSubmitterTickets();
      if (canAssign) {
        fetchAvailableUsers();
      }
      // Auto-change status to in_progress when management views an open ticket
      if (isManagement && ticket.status === 'open') {
        autoMarkInProgress();
      }
    }
  }, [open]);

  const autoMarkInProgress = async () => {
    try {
      const { error } = await supabase
        .from('tickets')
        .update({ status: 'in_progress' as const })
        .eq('id', ticket.id)
        .eq('status', 'open');

      if (!error) {
        setSelectedStatus('in_progress');

        // Notify the submitter that their ticket is being reviewed
        await supabase.from('notifications').insert({
          user_id: ticket.submitted_by,
          title: 'Ticket In Progress',
          message: `Your ticket "${ticket.subject}" is now being reviewed by management.`,
          type: 'ticket_assigned',
          source_type: 'ticket',
          source_id: ticket.id,
        });

        onUpdate();
      }
    } catch (error) {
      console.error('Error auto-marking ticket:', error);
    }
  };

  const fetchSubmitterProfile = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('name, crm_name, position')
      .eq('user_id', ticket.submitted_by)
      .maybeSingle();

    if (data) {
      setSubmitterProfile(data);
    }
  };

  const fetchSubmitterTickets = async () => {
    // Fetch all tickets by the same submitter (for management/senior view)
    if (!isManagement && !isSeniorOrCoach) return;

    const { data } = await supabase
      .from('tickets')
      .select('id, subject, status, priority, created_at, ticket_type')
      .eq('submitted_by', ticket.submitted_by)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(20);

    if (data) {
      setSubmitterTickets(data);
    }
  };

  const fetchRemarks = async () => {
    const { data, error } = await supabase
      .from('ticket_remarks')
      .select('*')
      .eq('ticket_id', ticket.id)
      .order('created_at', { ascending: true });

    if (!error && data) {
      // Fetch user names and CRM names
      const userIds = [...new Set(data.map(r => r.user_id))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, name, crm_name')
        .in('user_id', userIds);

      const remarksWithNames = data.map(r => ({
        ...r,
        user_name: profiles?.find(p => p.user_id === r.user_id)?.name || 'Unknown',
        user_crm_name: profiles?.find(p => p.user_id === r.user_id)?.crm_name || undefined,
      }));
      setRemarks(remarksWithNames);

      // Extract image URLs from remarks
      const images: string[] = [];
      remarksWithNames.forEach(r => {
        if (r.remark_text.startsWith('[Screenshot attached]')) {
          const url = r.remark_text.replace('[Screenshot attached] ', '').trim();
          if (url) images.push(url);
        }
        // Also check for inline image URLs in remark text
        const urlRegex = /https?:\/\/[^\s]+\.(png|jpg|jpeg|gif|webp|bmp)/gi;
        const matches = r.remark_text.match(urlRegex);
        if (matches) {
          matches.forEach(m => {
            if (!images.includes(m)) images.push(m);
          });
        }
      });
      setTicketImages(images);
    }
  };

  const fetchAvailableUsers = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('user_id, name, crm_name')
      .eq('is_active', true)
      .order('name');

    if (data) {
      setAvailableUsers(data.filter(u => u.crm_name));
    }
  };

  const handleAddRemark = async () => {
    if (!newRemark.trim() && !remarkScreenshotUrl) return;

    const { data: { user: currentUser } } = await supabase.auth.getUser();
    if (!currentUser) return;

    setIsLoading(true);

    // Add text remark
    if (newRemark.trim()) {
      const { error } = await supabase
        .from('ticket_remarks')
        .insert({
          ticket_id: ticket.id,
          user_id: currentUser.id,
          remark_text: newRemark.trim()
        });

      if (error) {
        toast.error('Failed to add remark');
        setIsLoading(false);
        return;
      }
    }

    // Add screenshot as separate remark if present
    if (remarkScreenshotUrl) {
      await supabase
        .from('ticket_remarks')
        .insert({
          ticket_id: ticket.id,
          user_id: currentUser.id,
          remark_text: `[Screenshot attached] ${remarkScreenshotUrl}`
        });
    }

    toast.success('Remark added');
    setNewRemark('');
    setRemarkScreenshotUrl('');
    fetchRemarks();
    setIsLoading(false);
  };

  const handleStatusChange = async () => {
    if (selectedStatus === ticket.status) return;

    setIsLoading(true);
    const { error } = await supabase
      .from('tickets')
      .update({ status: selectedStatus as 'open' | 'in_progress' | 'resolved' | 'closed' })
      .eq('id', ticket.id);

    if (error) {
      toast.error('Failed to update status');
    } else {
      toast.success('Status updated');

      // Notify submitter when ticket is resolved or closed
      if (selectedStatus === 'resolved' || selectedStatus === 'closed') {
        await supabase.from('notifications').insert({
          user_id: ticket.submitted_by,
          title: `Ticket ${selectedStatus === 'resolved' ? 'Resolved' : 'Closed'}`,
          message: `Your ticket "${ticket.subject}" has been ${selectedStatus}.`,
          type: 'ticket_resolved',
          source_type: 'ticket',
          source_id: ticket.id,
        });
      }

      onUpdate();
      setActiveAction(null);
    }
    setIsLoading(false);
  };

  const handleAssign = async () => {
    if (!selectedAssignee) return;

    const { data: { user: currentUser } } = await supabase.auth.getUser();
    if (!currentUser) return;

    setIsLoading(true);
    const { error } = await supabase
      .from('tickets')
      .update({
        assigned_to: selectedAssignee,
        assigned_by: currentUser.id,
        assigned_at: new Date().toISOString()
      })
      .eq('id', ticket.id);

    if (error) {
      toast.error('Failed to assign ticket');
    } else {
      toast.success('Ticket assigned');
      onUpdate();
      setActiveAction(null);
    }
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
    critical: 'bg-destructive/10 text-destructive',
  };

  const typeLabels: Record<string, string> = {
    escalation: 'Escalation',
    agent_request: 'Agent Request',
    customer_request: 'Customer Request',
    department_consultation: 'Dept. Consultation',
  };

  const isImageRemark = (text: string) => text.startsWith('[Screenshot attached]');

  const getImageUrl = (text: string) => text.replace('[Screenshot attached] ', '').trim();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Eye className="mr-1 h-3 w-3" />
          View
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="truncate">{ticket.subject}</span>
            <Badge variant="outline" className={priorityColors[ticket.priority]}>
              {ticket.priority}
            </Badge>
            {(ticket.priority === 'urgent' || ticket.priority === 'critical') && (
              <AlertTriangle className="h-4 w-4 text-destructive animate-pulse" />
            )}
          </DialogTitle>
          <DialogDescription>
            {typeLabels[ticket.ticket_type]} • Created {format(new Date(ticket.created_at), 'MMM d, yyyy h:mm a')}
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="details" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="remarks">
              Remarks ({remarks.filter(r => !isImageRemark(r.remark_text)).length})
            </TabsTrigger>
            {(isManagement || isSeniorOrCoach) && (
              <TabsTrigger value="submitter-history">
                Submitter History ({submitterTickets.length})
              </TabsTrigger>
            )}
          </TabsList>

          {/* Details Tab */}
          <TabsContent value="details">
            <ScrollArea className="max-h-[50vh] pr-4">
              <div className="space-y-4">
                {/* Status and Submitter Info */}
                <div className="flex items-center gap-4 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">Status:</span>
                    <Badge variant="outline" className={statusColors[ticket.status === 'open' && isManagement ? 'in_progress' : ticket.status]}>
                      {(ticket.status === 'open' && isManagement ? 'in_progress' : ticket.status).replace('_', ' ')}
                    </Badge>
                  </div>
                </div>

                {/* Submitter CRM Info - prominent display */}
                {submitterProfile && (
                  <Card className="p-4 bg-accent/20 border-accent/40">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <User className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-semibold text-sm">{submitterProfile.name}</p>
                        {submitterProfile.crm_name && (
                          <p className="text-sm text-primary font-medium">CRM: {submitterProfile.crm_name}</p>
                        )}
                        {submitterProfile.position && (
                          <p className="text-xs text-muted-foreground">{submitterProfile.position}</p>
                        )}
                      </div>
                    </div>
                  </Card>
                )}

                {/* Description */}
                {ticket.description && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium">Description</h4>
                    <p className="text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
                      {ticket.description}
                    </p>
                  </div>
                )}

                {/* Attached Images Gallery */}
                {ticketImages.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium flex items-center gap-2">
                      <Image className="h-4 w-4" />
                      Attached Images ({ticketImages.length})
                    </h4>
                    <div className="grid grid-cols-3 gap-2">
                      {ticketImages.map((imgUrl, idx) => (
                        <Card
                          key={idx}
                          className="p-1 cursor-pointer hover:ring-2 hover:ring-primary transition-all overflow-hidden"
                          onClick={() => setSelectedImage(imgUrl)}
                        >
                          <img
                            src={imgUrl}
                            alt={`Attachment ${idx + 1}`}
                            className="w-full h-24 object-cover rounded"
                          />
                        </Card>
                      ))}
                    </div>

                    {/* Full-size image viewer */}
                    {selectedImage && (
                      <Dialog open={!!selectedImage} onOpenChange={() => setSelectedImage(null)}>
                        <DialogContent className="max-w-4xl">
                          <img
                            src={selectedImage}
                            alt="Full size attachment"
                            className="w-full h-auto max-h-[80vh] object-contain rounded"
                          />
                        </DialogContent>
                      </Dialog>
                    )}
                  </div>
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Remarks Tab */}
          <TabsContent value="remarks">
            <ScrollArea className="max-h-[50vh] pr-4">
              <div className="space-y-3">
                {/* Add Remark */}
                <div className="space-y-2 border rounded-lg p-3 bg-muted/20">
                  <Textarea
                    placeholder="Add a remark..."
                    value={newRemark}
                    onChange={(e) => setNewRemark(e.target.value)}
                    rows={2}
                  />
                  <div className="space-y-2">
                    <TicketScreenshotUploader
                      onUpload={(url) => setRemarkScreenshotUrl(url)}
                      existingUrl={remarkScreenshotUrl || undefined}
                      onRemove={() => setRemarkScreenshotUrl('')}
                    />
                  </div>
                  <Button
                    size="sm"
                    onClick={handleAddRemark}
                    disabled={(!newRemark.trim() && !remarkScreenshotUrl) || isLoading}
                  >
                    <Send className="mr-1 h-3 w-3" />
                    Add Remark
                  </Button>
                </div>

                {/* Existing Remarks */}
                <div className="space-y-2">
                  {remarks.map((remark) => (
                    <div key={remark.id} className="bg-muted/30 rounded-lg p-3 space-y-1">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{remark.user_name}</span>
                          {remark.user_crm_name && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                              {remark.user_crm_name}
                            </Badge>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(remark.created_at), 'MMM d, h:mm a')}
                        </span>
                      </div>
                      {isImageRemark(remark.remark_text) ? (
                        <div className="mt-2">
                          <img
                            src={getImageUrl(remark.remark_text)}
                            alt="Attached screenshot"
                            className="max-w-full h-auto max-h-48 rounded cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() => setSelectedImage(getImageUrl(remark.remark_text))}
                          />
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">{remark.remark_text}</p>
                      )}
                    </div>
                  ))}
                  {remarks.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      No remarks yet
                    </p>
                  )}
                </div>
              </div>
            </ScrollArea>
          </TabsContent>

          {/* Submitter History Tab (Management/Seniors only) */}
          {(isManagement || isSeniorOrCoach) && (
            <TabsContent value="submitter-history">
              <ScrollArea className="max-h-[50vh] pr-4">
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground mb-3">
                    All tickets submitted by {submitterProfile?.crm_name || submitterProfile?.name || 'this user'}
                  </p>
                  {submitterTickets.map((st) => (
                    <div
                      key={st.id}
                      className={`flex items-center justify-between p-3 border rounded-lg ${st.id === ticket.id ? 'ring-2 ring-primary bg-primary/5' : 'hover:bg-muted/50'}`}
                    >
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className={priorityColors[st.priority]}>
                          {st.priority}
                        </Badge>
                        <div>
                          <p className="text-sm font-medium">
                            {st.subject}
                            {st.id === ticket.id && (
                              <span className="ml-2 text-xs text-primary">(current)</span>
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {typeLabels[st.ticket_type] || st.ticket_type} • {format(new Date(st.created_at), 'MMM d, yyyy')}
                          </p>
                        </div>
                      </div>
                      <Badge variant="outline" className={statusColors[st.status]}>
                        {st.status.replace('_', ' ')}
                      </Badge>
                    </div>
                  ))}
                  {submitterTickets.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-4">
                      No other tickets from this submitter
                    </p>
                  )}
                </div>
              </ScrollArea>
            </TabsContent>
          )}
        </Tabs>

        <Separator />

        {/* Action Buttons */}
        <div className="flex flex-col gap-3">
          {activeAction === 'status' && canChangeStatus && (
            <div className="flex items-center gap-2">
              <Label className="w-24">New Status:</Label>
              <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                <SelectTrigger className="flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="open">Open</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                  <SelectItem value="closed">Closed</SelectItem>
                </SelectContent>
              </Select>
              <Button size="sm" onClick={handleStatusChange} disabled={isLoading}>
                <CheckCircle className="mr-1 h-3 w-3" />
                Save
              </Button>
            </div>
          )}

          {activeAction === 'assign' && canAssign && (
            <div className="flex items-center gap-2">
              <Label className="w-24">Assign to:</Label>
              <Select value={selectedAssignee} onValueChange={setSelectedAssignee}>
                <SelectTrigger className="flex-1">
                  <SelectValue placeholder="Select user..." />
                </SelectTrigger>
                <SelectContent>
                  {availableUsers.map((u) => (
                    <SelectItem key={u.user_id} value={u.user_id}>
                      {u.name} ({u.crm_name})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button size="sm" onClick={handleAssign} disabled={isLoading || !selectedAssignee}>
                <CheckCircle className="mr-1 h-3 w-3" />
                Assign
              </Button>
            </div>
          )}

          <div className="flex gap-2">
            {canChangeStatus && (
              <Button
                variant={activeAction === 'status' ? 'default' : 'outline'}
                onClick={() => setActiveAction(activeAction === 'status' ? null : 'status')}
              >
                <Clock className="mr-1 h-4 w-4" />
                Change Status
              </Button>
            )}
            {canAssign && (
              <Button
                variant={activeAction === 'assign' ? 'default' : 'outline'}
                onClick={() => setActiveAction(activeAction === 'assign' ? null : 'assign')}
              >
                <UserPlus className="mr-1 h-4 w-4" />
                Assign
              </Button>
            )}
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
