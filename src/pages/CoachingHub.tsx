import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Heart, Users, Calendar, Clock, CheckCircle, AlertCircle, ChevronDown, ChevronRight, Eye, BarChart3, FileText, Volume2, Image as ImageIcon, Send, Loader2, History } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { MiroBoardViewer } from '@/components/coaching/MiroBoardViewer';
import { useAuditLog } from '@/hooks/useAuditLog';


interface CoachingTicket {
  id: string;
  coaching_points: any;
  action_items: any;
  coaching_minutes: number | null;
  status: string;
  scheduled_date: string | null;
  created_at: string;
  created_by: string;
  agent_id: string;
  agent_name?: string;
  audit_id: string | null;
  closing_remark?: string | null;
}

interface AgentProfile {
  user_id: string;
  name: string;
  crm_name: string | null;
}

const ACTIVE_STATUSES = ['pending', 'scheduled'];
const HISTORY_STATUSES = ['coached', 'completed', 'closed'];

export default function CoachingHub() {
  const { role } = useAuth();
  const { logAction } = useAuditLog();
  const [myTickets, setMyTickets] = useState<CoachingTicket[]>([]);
  const [teamTickets, setTeamTickets] = useState<CoachingTicket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedTicket, setExpandedTicket] = useState<string | null>(null);
  const [auditArtifacts, setAuditArtifacts] = useState<Record<string, { audioUrl: string | null; screenshotUrl: string | null; overallScore: number | null; customerId: string | null; studentId: string | null }>>({});
  const [closingRemarks, setClosingRemarks] = useState<Record<string, string>>({});
  const [isClosing, setIsClosing] = useState<string | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<string>('active');
  const [agentProfiles, setAgentProfiles] = useState<Record<string, AgentProfile>>({});

  // Role-based access logic
  const isAgentOrTrainee = ['agent', 'trainee'].includes(role);
  const isSeniorOrCoach = ['senior_agent', 'coach'].includes(role);
  const isTrainer = role === 'trainer';
  const isManagement = ['team_leader', 'quality', 'operation_manager', 'business_line_manager', 'admin', 'lnd_management'].includes(role);

  const fetchTickets = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: receivedData, error: receivedError } = await supabase
        .from('coaching_tickets')
        .select('*')
        .eq('agent_id', user.id)
        .order('created_at', { ascending: false });

      if (receivedError) throw receivedError;
      setMyTickets(receivedData || []);

      if (isSeniorOrCoach || isTrainer || isManagement) {
        const { data: teamData, error: teamError } = await supabase
          .from('coaching_tickets')
          .select('*')
          .neq('agent_id', user.id)
          .order('created_at', { ascending: false });

        if (teamError) throw teamError;
        setTeamTickets(teamData || []);
      }
    } catch (error) {
      console.error('Error fetching tickets:', error);
    } finally {
      setIsLoading(false);
    }
  }, [role]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  // Realtime subscription for coaching_tickets
  const fetchRef = useRef(fetchTickets);
  useEffect(() => { fetchRef.current = fetchTickets; }, [fetchTickets]);

  useEffect(() => {
    const channel = supabase
      .channel('coaching-tickets-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'coaching_tickets' }, () => {
        fetchRef.current();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  // Fetch audit artifacts when a ticket with audit_id is expanded
  useEffect(() => {
    if (!expandedTicket) return;
    const ticket = [...myTickets, ...teamTickets].find((t) => t.id === expandedTicket);
    if (!ticket?.audit_id || auditArtifacts[expandedTicket]) return;

    const fetchArtifacts = async () => {
      try {
        const { data, error } = await supabase
          .from('call_audits')
          .select('audio_url, remark_screenshot_url, overall_score, customer_id, student_id')
          .eq('id', ticket.audit_id!)
          .single();
        if (error) throw error;

        let audioUrl: string | null = null;
        let screenshotUrl: string | null = null;

        if (data.audio_url) {
          const { data: signed } = await supabase.storage.from('audit-uploads').createSignedUrl(data.audio_url, 3600);
          if (signed) audioUrl = signed.signedUrl;
        }
        if (data.remark_screenshot_url) {
          const { data: signed } = await supabase.storage.from('audit-uploads').createSignedUrl(data.remark_screenshot_url, 3600);
          if (signed) screenshotUrl = signed.signedUrl;
        }

        setAuditArtifacts((prev) => ({ ...prev, [expandedTicket]: { audioUrl, screenshotUrl, overallScore: data.overall_score, customerId: data.customer_id, studentId: data.student_id } }));
      } catch (err) {
        console.error('Error fetching audit artifacts:', err);
      }
    };
    fetchArtifacts();
  }, [expandedTicket, myTickets, teamTickets]);

  const handleMarkAsReviewed = async (ticketId: string) => {
    try {
      const { error } = await supabase
        .from('coaching_tickets')
        .update({ status: 'completed', completed_at: new Date().toISOString() })
        .eq('id', ticketId);

      if (error) throw error;

      logAction('complete_coaching', `Marked coaching ticket as reviewed`, 'coaching_ticket', ticketId);
      toast.success('Coaching ticket marked as reviewed');
    } catch (error) {
      console.error('Error updating ticket:', error);
      toast.error('Failed to update ticket');
    }
  };

  const handleSubmitAndClose = async (ticketId: string) => {
    const remark = closingRemarks[ticketId]?.trim();
    if (!remark) return;
    setIsClosing(ticketId);
    try {
      const { error } = await supabase
        .from('coaching_tickets')
        .update({
          status: 'coached' as any,
          completed_at: new Date().toISOString(),
          closing_remark: remark,
        } as any)
        .eq('id', ticketId);
      if (error) throw error;

      logAction('close_coaching', `Closed coaching ticket with remark`, 'coaching_ticket', ticketId);
      toast.success('Coaching ticket closed and moved to history');
      setClosingRemarks((prev) => ({ ...prev, [ticketId]: '' }));
      setExpandedTicket(null);
    } catch (error: any) {
      console.error('Error closing ticket:', error);
      toast.error('Failed to close ticket');
    } finally {
      setIsClosing(null);
    }
  };

  // Split tickets into active and history
  const myActiveTickets = useMemo(() => myTickets.filter(t => ACTIVE_STATUSES.includes(t.status)), [myTickets]);
  const myHistoryTickets = useMemo(() => myTickets.filter(t => HISTORY_STATUSES.includes(t.status)), [myTickets]);
  const teamActiveTickets = useMemo(() => teamTickets.filter(t => ACTIVE_STATUSES.includes(t.status)), [teamTickets]);
  const teamHistoryTickets = useMemo(() => teamTickets.filter(t => HISTORY_STATUSES.includes(t.status)), [teamTickets]);

  const pendingCount = myActiveTickets.length;
  const completedCount = myHistoryTickets.length;
  const totalMinutes = myActiveTickets.reduce((sum, t) => sum + (t.coaching_minutes || 0), 0);

  // Collect unique agent IDs from all tickets for profile lookup
  const allAgentIds = useMemo(() => {
    const ids = new Set<string>();
    [...myTickets, ...teamTickets].forEach((t) => ids.add(t.agent_id));
    return Array.from(ids);
  }, [myTickets, teamTickets]);

  // Batch-fetch individual audit scores for each ticket's specific call
  const [auditScores, setAuditScores] = useState<Record<string, number | null>>({});
  useEffect(() => {
    const allTickets = [...myTickets, ...teamTickets];
    const auditIds = allTickets.map(t => t.audit_id).filter(Boolean) as string[];
    if (auditIds.length === 0) return;

    const fetchAuditScores = async () => {
      try {
        const { data, error } = await supabase
          .from('call_audits')
          .select('id, overall_score')
          .in('id', auditIds);
        if (error) throw error;
        const map: Record<string, number | null> = {};
        (data || []).forEach((row: any) => { map[row.id] = row.overall_score; });
        setAuditScores(map);
      } catch (err) {
        console.error('Error fetching audit scores:', err);
      }
    };
    fetchAuditScores();
  }, [myTickets, teamTickets]);

  // Fetch agent profiles (name + crm_name) for display
  useEffect(() => {
    if (allAgentIds.length === 0) return;
    const fetchProfiles = async () => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('user_id, name, crm_name')
          .in('user_id', allAgentIds);
        if (error) throw error;
        const map: Record<string, AgentProfile> = {};
        (data || []).forEach((p: any) => { map[p.user_id] = p; });
        setAgentProfiles(map);
      } catch (err) {
        console.error('Error fetching agent profiles:', err);
      }
    };
    fetchProfiles();
  }, [allAgentIds]);

  // Team quality average
  const teamQualityAvg = useMemo(() => {
    const agentsWithScores = Object.values(qualityScores).filter((s) => s.totalCalls > 0);
    if (agentsWithScores.length === 0) return null;
    const sum = agentsWithScores.reduce((acc, s) => acc + s.averageScore, 0);
    return Math.round((sum / agentsWithScores.length) * 100) / 100;
  }, [qualityScores]);

  const statusColors: Record<string, string> = {
    pending: 'bg-warning/10 text-warning border-warning/20',
    scheduled: 'bg-secondary/10 text-secondary border-secondary/20',
    completed: 'bg-success/10 text-success border-success/20',
    coached: 'bg-primary/10 text-primary border-primary/20',
    closed: 'bg-muted text-muted-foreground border-muted',
  };

  const priorityColors: Record<string, string> = {
    high: 'bg-destructive/10 text-destructive border-destructive/20',
    medium: 'bg-warning/10 text-warning border-warning/20',
    low: 'bg-success/10 text-success border-success/20',
  };

  const renderTicketCard = (ticket: CoachingTicket, showMarkReviewed: boolean, isHistory: boolean) => (
    <Collapsible
      key={ticket.id}
      open={expandedTicket === ticket.id}
      onOpenChange={(open) => setExpandedTicket(open ? ticket.id : null)}
    >
      <Card className={`shadow-sm hover:shadow-md transition-shadow ${isHistory ? 'opacity-90' : ''}`}>
        <CollapsibleTrigger className="w-full">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {expandedTicket === ticket.id ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
                 <div className="text-left">
                  <p className="font-medium text-sm">
                    {agentProfiles[ticket.agent_id]
                      ? `${agentProfiles[ticket.agent_id].name}${agentProfiles[ticket.agent_id].crm_name ? ` (${agentProfiles[ticket.agent_id].crm_name})` : ''}`
                      : `Coaching Session`} - {format(new Date(ticket.created_at), 'MMM d, yyyy')}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {(Array.isArray(ticket.coaching_points) ? ticket.coaching_points.length : 0)} points • {ticket.coaching_minutes || 0} min
                    {qualityScores[ticket.agent_id]?.totalCalls > 0 && (
                      <span className={`ml-2 font-medium ${qualityScores[ticket.agent_id].averageScore >= 75 ? 'text-green-600' : qualityScores[ticket.agent_id].averageScore >= 50 ? 'text-yellow-600' : 'text-red-600'}`}>
                        • Quality: {qualityScores[ticket.agent_id].averageScore.toFixed(1)}% ({qualityScores[ticket.agent_id].totalCalls} calls)
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <Badge variant="outline" className={statusColors[ticket.status]}>
                {ticket.status}
              </Badge>
            </div>
          </CardContent>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="pt-0 pb-4 px-4">
            <div className="border-t pt-4 space-y-4">
              {Array.isArray(ticket.coaching_points) && ticket.coaching_points.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-2">Coaching Points</p>
                  <div className="space-y-2">
                    {ticket.coaching_points.map((point: any, idx: number) => (
                      <div key={idx} className="bg-muted/50 rounded-lg p-3">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-medium text-sm">{point.title}</p>
                          {point.priority && (
                            <Badge variant="outline" className={priorityColors[point.priority]}>
                              {point.priority}
                            </Badge>
                          )}
                        </div>
                        {point.description && (
                          <p className="text-xs text-muted-foreground">{point.description}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(ticket.action_items) && ticket.action_items.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-2">Action Items</p>
                  <div className="space-y-2">
                    {ticket.action_items.map((item: any, idx: number) => (
                      <div key={idx} className="flex items-start gap-2 text-sm">
                        <span className="text-primary font-bold">{idx + 1}.</span>
                        <div>
                          <p>{item.action}</p>
                          <p className="text-xs text-muted-foreground">
                            Due in {item.due_in_days} days
                            {item.measurable_outcome && ` • ${item.measurable_outcome}`}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Inline Audio Player */}
              {ticket.audit_id && auditArtifacts[ticket.id]?.audioUrl && (
                <Card className="border-muted">
                  <CardHeader className="pb-2 py-3 px-4">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <Volume2 className="h-4 w-4" /> Call Recording
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-4 pb-3">
                    <audio controls className="w-full" src={auditArtifacts[ticket.id].audioUrl!}>
                      Your browser does not support the audio element.
                    </audio>
                  </CardContent>
                </Card>
              )}

              {/* Inline Remark Screenshot */}
              {ticket.audit_id && auditArtifacts[ticket.id]?.screenshotUrl && (
                <Card className="border-muted">
                  <CardHeader className="pb-2 py-3 px-4">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <ImageIcon className="h-4 w-4" /> Remark Screenshot
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-4 pb-3">
                    <img
                      src={auditArtifacts[ticket.id].screenshotUrl!}
                      alt="Remark screenshot"
                      className="w-full rounded-lg border max-h-[400px] object-contain"
                    />
                  </CardContent>
                </Card>
              )}

              {/* Customer / Student ID from audit */}
              {ticket.audit_id && auditArtifacts[ticket.id] && (auditArtifacts[ticket.id].customerId || auditArtifacts[ticket.id].studentId) && (
                <div className="flex gap-4 text-sm">
                  {auditArtifacts[ticket.id].studentId && (
                    <div>
                      <span className="text-muted-foreground">Student ID: </span>
                      <span className="font-medium">{auditArtifacts[ticket.id].studentId}</span>
                    </div>
                  )}
                  {auditArtifacts[ticket.id].customerId && (
                    <div>
                      <span className="text-muted-foreground">Customer ID: </span>
                      <span className="font-medium">{auditArtifacts[ticket.id].customerId}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Read-only closing remark for history tickets */}
              {isHistory && ticket.closing_remark && (
                <Card className="border-muted">
                  <CardHeader className="pb-2 py-3 px-4">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <FileText className="h-4 w-4" /> Agent Closing Remark
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="px-4 pb-3">
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">{ticket.closing_remark}</p>
                  </CardContent>
                </Card>
              )}

              {/* Closing Remark & Submit — only for active tickets */}
              {!isHistory && showMarkReviewed && (
                <Card className="border-primary/30">
                  <CardHeader className="pb-2 py-3 px-4">
                    <CardTitle className="text-sm">Complete & Close Ticket</CardTitle>
                  </CardHeader>
                  <CardContent className="px-4 pb-3 space-y-3">
                    <div>
                      <Label htmlFor={`remark-${ticket.id}`} className="text-xs">Closing Remark</Label>
                      <Textarea
                        id={`remark-${ticket.id}`}
                        placeholder="Write your closing remark before submitting..."
                        value={closingRemarks[ticket.id] || ''}
                        onChange={(e) => setClosingRemarks((prev) => ({ ...prev, [ticket.id]: e.target.value }))}
                        rows={3}
                      />
                    </div>
                    <Button
                      className="w-full"
                      size="sm"
                      disabled={isClosing === ticket.id || !(closingRemarks[ticket.id]?.trim())}
                      onClick={() => handleSubmitAndClose(ticket.id)}
                    >
                      {isClosing === ticket.id ? (
                        <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Closing...</>
                      ) : (
                        <><Send className="h-4 w-4 mr-2" /> Complete & Close Ticket</>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );

  const renderTicketSection = (activeTickets: CoachingTicket[], historyTickets: CoachingTicket[], showMark: boolean) => (
    <Tabs value={activeSubTab} onValueChange={setActiveSubTab} className="space-y-4">
      <TabsList>
        <TabsTrigger value="active" className="flex items-center gap-2">
          <AlertCircle className="h-3.5 w-3.5" />
          Active ({activeTickets.length})
        </TabsTrigger>
        <TabsTrigger value="history" className="flex items-center gap-2">
          <History className="h-3.5 w-3.5" />
          Coaching History ({historyTickets.length})
        </TabsTrigger>
      </TabsList>

      <TabsContent value="active">
        <ScrollArea className="h-[500px]">
          <div className="space-y-3 pr-4">
            {activeTickets.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No active coaching tickets.</p>
            ) : (
              activeTickets.map((ticket) => renderTicketCard(ticket, showMark, false))
            )}
          </div>
        </ScrollArea>
      </TabsContent>

      <TabsContent value="history">
        <ScrollArea className="h-[500px]">
          <div className="space-y-3 pr-4">
            {historyTickets.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No coaching history yet.</p>
            ) : (
              historyTickets.map((ticket) => renderTicketCard(ticket, false, true))
            )}
          </div>
        </ScrollArea>
      </TabsContent>
    </Tabs>
  );

  // Get tab configuration based on role
  const getTabConfig = () => {
    if (isAgentOrTrainee) {
      return [{ value: 'my-tickets', label: 'My Coaching Hub', activeTickets: myActiveTickets, historyTickets: myHistoryTickets, showMark: true }];
    }
    if (isSeniorOrCoach) {
      return [
        { value: 'my-tickets', label: 'My Coaching Hub', activeTickets: myActiveTickets, historyTickets: myHistoryTickets, showMark: true },
        { value: 'small-team', label: 'Team Coaching Hub', activeTickets: teamActiveTickets, historyTickets: teamHistoryTickets, showMark: false },
      ];
    }
    if (isTrainer) {
      return [
        { value: 'my-tickets', label: 'My Coaching Hub', activeTickets: myActiveTickets, historyTickets: myHistoryTickets, showMark: true },
        { value: 'trainees', label: 'Trainee Coaching Hub', activeTickets: teamActiveTickets, historyTickets: teamHistoryTickets, showMark: false },
      ];
    }
    // Management roles
    return [
      { value: 'my-tickets', label: 'My Coaching Hub', activeTickets: myActiveTickets, historyTickets: myHistoryTickets, showMark: true },
      { value: 'team-overview', label: 'Team Coaching Overview', activeTickets: teamActiveTickets, historyTickets: teamHistoryTickets, showMark: true },
    ];
  };

  const tabConfig = getTabConfig();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Coaching Hub</h1>
        <p className="text-muted-foreground">Your coaching sessions and performance feedback</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Sessions</CardTitle>
            <AlertCircle className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pendingCount}</div>
            <p className="text-xs text-muted-foreground">Active tickets</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <CheckCircle className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completedCount}</div>
            <p className="text-xs text-muted-foreground">In coaching history</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Tickets</CardTitle>
            <Heart className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{myTickets.length}</div>
            <p className="text-xs text-muted-foreground">All time</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Est. Coaching Time</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalMinutes} min</div>
            <p className="text-xs text-muted-foreground">Remaining</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Monthly Quality Avg</CardTitle>
            <BarChart3 className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${teamQualityAvg !== null ? (teamQualityAvg >= 75 ? 'text-green-600' : teamQualityAvg >= 50 ? 'text-yellow-600' : 'text-red-600') : 'text-muted-foreground'}`}>
              {teamQualityAvg !== null ? `${teamQualityAvg.toFixed(1)}%` : 'N/A'}
            </div>
            <p className="text-xs text-muted-foreground">Sum of scores / monitored calls</p>
          </CardContent>
        </Card>
      </div>

      {tabConfig.length > 1 ? (
        <Tabs defaultValue={tabConfig[0].value} className="space-y-4">
          <TabsList>
            {tabConfig.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value}>{tab.label}</TabsTrigger>
            ))}
          </TabsList>

          {tabConfig.map((tab) => (
            <TabsContent key={tab.value} value={tab.value}>
              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle>{tab.label}</CardTitle>
                  <CardDescription>
                    {tab.value === 'my-tickets' 
                      ? 'Feedback and action items from quality audits'
                      : `Coaching tickets for your ${isTrainer ? 'trainees' : 'team'}`
                    }
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {isLoading ? (
                    <p className="text-muted-foreground text-center py-8">Loading tickets...</p>
                  ) : (
                    renderTicketSection(tab.activeTickets, tab.historyTickets, tab.showMark)
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          ))}
        </Tabs>
      ) : (
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Your Coaching Tickets</CardTitle>
            <CardDescription>Feedback and action items from quality audits</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-muted-foreground text-center py-8">Loading tickets...</p>
            ) : (
              renderTicketSection(myActiveTickets, myHistoryTickets, true)
            )}
          </CardContent>
        </Card>
      )}

      {/* Miro Process Maps - Admin only */}
      {role === 'admin' && <MiroBoardViewer />}

    </div>
  );
}
