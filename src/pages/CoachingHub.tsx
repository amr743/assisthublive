import { useState, useEffect } from 'react';
import { Heart, Users, Calendar, Clock, CheckCircle, AlertCircle, ChevronDown, ChevronRight, Eye } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Textarea } from '@/components/ui/textarea';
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
  overall_score?: number | null;
  scorecard_data?: Record<string, { passed: boolean | null; notes: string }>;
  audio_storage_path?: string | null;
  audio_bucket?: string | null;
  transcript?: string | null;
  analysis?: any;
  remark_screenshot_path?: string | null;
  remark_screenshot_bucket?: string | null;
  agent_remark?: string | null;
}

export default function CoachingHub() {
  const { role } = useAuth();
  const { logAction } = useAuditLog();
  const [myTickets, setMyTickets] = useState<CoachingTicket[]>([]);
  const [teamTickets, setTeamTickets] = useState<CoachingTicket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedTicket, setExpandedTicket] = useState<string | null>(null);
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});
  const [screenshotUrls, setScreenshotUrls] = useState<Record<string, string>>({});
  const [remarkDrafts, setRemarkDrafts] = useState<Record<string, string>>({});

  // Role-based access logic
  const isAgentOrTrainee = ['agent', 'trainee'].includes(role);
  const isSeniorOrCoach = ['senior_agent', 'coach'].includes(role);
  const isTrainer = role === 'trainer';
  const isManagement = ['team_leader', 'quality', 'operation_manager', 'business_line_manager', 'admin', 'lnd_management'].includes(role);

  useEffect(() => {
    fetchTickets();
  }, [role]);

  useEffect(() => {
    if (!expandedTicket) return;
    const ticket = [...myTickets, ...teamTickets].find(t => t.id === expandedTicket);
    if (!ticket) return;

    if (ticket.audio_storage_path && !audioUrls[ticket.id]) {
      const bucket = ticket.audio_bucket || 'audit-uploads';
      supabase.storage
        .from(bucket)
        .createSignedUrl(ticket.audio_storage_path, 3600)
        .then(({ data, error }) => {
          if (error || !data?.signedUrl) return;
          setAudioUrls((prev) => ({ ...prev, [ticket.id]: data.signedUrl }));
        });
    }

    if (ticket.remark_screenshot_path && !screenshotUrls[ticket.id]) {
      const bucket = ticket.remark_screenshot_bucket || 'audit-uploads';
      supabase.storage
        .from(bucket)
        .createSignedUrl(ticket.remark_screenshot_path, 3600)
        .then(({ data, error }) => {
          if (error || !data?.signedUrl) return;
          setScreenshotUrls((prev) => ({ ...prev, [ticket.id]: data.signedUrl }));
        });
    }
  }, [expandedTicket, myTickets, teamTickets, audioUrls, screenshotUrls]);

  const fetchTickets = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // My coaching tickets (received as agent)
      const { data: receivedData, error: receivedError } = await supabase
        .from('coaching_tickets')
        .select('*')
        .eq('agent_id', user.id)
        .order('created_at', { ascending: false });

      if (receivedError) throw receivedError;
      const receivedTickets = receivedData || [];
      setMyTickets(receivedTickets);

      // Team/hierarchy tickets based on role
      if (isSeniorOrCoach || isTrainer || isManagement) {
        // For seniors/coaches: small team tickets they created
        // For trainers: trainee tickets
        // For management: all team tickets based on hierarchy
        const { data: teamData, error: teamError } = await supabase
          .from('coaching_tickets')
          .select('*')
          .neq('agent_id', user.id)
          .order('created_at', { ascending: false });

        if (teamError) throw teamError;
        const teamResults = teamData || [];
        setTeamTickets(teamResults);

        setRemarkDrafts((prev) => {
          const next = { ...prev };
          [...receivedTickets, ...teamResults].forEach((ticket) => {
            if (ticket.agent_remark && next[ticket.id] === undefined) {
              next[ticket.id] = ticket.agent_remark;
            }
          });
          return next;
        });
      } else {
        setRemarkDrafts((prev) => {
          const next = { ...prev };
          receivedTickets.forEach((ticket) => {
            if (ticket.agent_remark && next[ticket.id] === undefined) {
              next[ticket.id] = ticket.agent_remark;
            }
          });
          return next;
        });
      }
    } catch (error) {
      console.error('Error fetching tickets:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleMarkAsReviewed = async (ticketId: string, remark?: string) => {
    try {
      const { error } = await supabase
        .from('coaching_tickets')
        .update({ 
          status: 'completed', 
          completed_at: new Date().toISOString(),
          agent_remark: remark || null,
        })
        .eq('id', ticketId);

      if (error) throw error;

      logAction('complete_coaching', `Marked coaching ticket as complete`, 'coaching_ticket', ticketId);
      toast.success('Coaching ticket marked as complete');
      fetchTickets();
    } catch (error) {
      console.error('Error updating ticket:', error);
      toast.error('Failed to update ticket');
    }
  };

  const pendingCount = myTickets.filter((t) => t.status === 'pending').length;
  const completedCount = myTickets.filter((t) => t.status === 'completed').length;
  const totalMinutes = myTickets.filter((t) => t.status !== 'completed').reduce((sum, t) => sum + (t.coaching_minutes || 0), 0);

  const statusColors: Record<string, string> = {
    pending: 'bg-warning/10 text-warning border-warning/20',
    scheduled: 'bg-secondary/10 text-secondary border-secondary/20',
    completed: 'bg-success/10 text-success border-success/20',
  };

  const priorityColors: Record<string, string> = {
    high: 'bg-destructive/10 text-destructive border-destructive/20',
    medium: 'bg-warning/10 text-warning border-warning/20',
    low: 'bg-success/10 text-success border-success/20',
  };

  const renderTicketList = (tickets: CoachingTicket[], showMarkReviewed: boolean) => (
    <ScrollArea className="h-[500px]">
      <div className="space-y-3 pr-4">
        {tickets.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            No coaching tickets found.
          </p>
        ) : (
          tickets.map((ticket) => (
            <Collapsible
              key={ticket.id}
              open={expandedTicket === ticket.id}
              onOpenChange={(open) => setExpandedTicket(open ? ticket.id : null)}
            >
              <Card className="shadow-sm hover:shadow-md transition-shadow">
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
                            Coaching Session - {format(new Date(ticket.created_at), 'MMM d, yyyy')}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {(Array.isArray(ticket.coaching_points) ? ticket.coaching_points.length : 0)} points • {ticket.coaching_minutes || 0} min
                          </p>
                        </div>
                      </div>
                      <Badge variant="outline" className={statusColors[ticket.status]}>
                        {ticket.status === 'pending' ? 'open' : ticket.status}
                      </Badge>
                    </div>
                  </CardContent>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <CardContent className="pt-0 pb-4 px-4">
                    <div className="border-t pt-4 space-y-4">
                      {ticket.overall_score !== null && ticket.overall_score !== undefined && (
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium">Quality Score</p>
                          <span className="text-sm font-semibold">{Math.round(ticket.overall_score)}%</span>
                        </div>
                      )}

                      {audioUrls[ticket.id] && (
                        <div className="space-y-2">
                          <p className="text-sm font-medium">Call Audio</p>
                          <audio controls src={audioUrls[ticket.id]} className="w-full" />
                        </div>
                      )}

                      {ticket.scorecard_data && Object.keys(ticket.scorecard_data).length > 0 && (
                        <div className="space-y-2">
                          <p className="text-sm font-medium">Scorecard Details</p>
                          <div className="space-y-2">
                            {Object.entries(ticket.scorecard_data).map(([key, value]) => {
                              const [category, attribute] = key.split('.');
                              return (
                                <div key={key} className="flex items-start justify-between gap-4 rounded-md border p-2">
                                  <div>
                                    <p className="text-xs uppercase text-muted-foreground">{category?.replace('_', ' ') || 'General'}</p>
                                    <p className="text-sm font-medium">{attribute?.replace(/_/g, ' ') || key}</p>
                                    {value?.notes && (
                                      <p className="text-xs text-muted-foreground mt-1">{value.notes}</p>
                                    )}
                                  </div>
                                  <Badge
                                    variant="outline"
                                    className={value?.passed ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : value?.passed === false ? 'bg-red-50 text-red-700 border-red-200' : 'bg-muted text-muted-foreground'}
                                  >
                                    {value?.passed === true ? 'Pass' : value?.passed === false ? 'Fail' : 'N/A'}
                                  </Badge>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {screenshotUrls[ticket.id] && (
                        <div className="space-y-2">
                          <p className="text-sm font-medium">Remark Screenshot</p>
                          <img src={screenshotUrls[ticket.id]} alt="Remark Screenshot" className="w-full rounded-lg border" />
                        </div>
                      )}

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

                      {showMarkReviewed && ticket.status !== 'completed' && (
                        <div className="space-y-2">
                          <Textarea
                            placeholder="Add a remark before marking complete..."
                            value={remarkDrafts[ticket.id] || ''}
                            onChange={(e) => setRemarkDrafts((prev) => ({ ...prev, [ticket.id]: e.target.value }))}
                            rows={3}
                          />
                          <Button
                            variant="default"
                            size="sm"
                            className="w-full"
                            onClick={() => handleMarkAsReviewed(ticket.id, remarkDrafts[ticket.id])}
                          >
                            <CheckCircle className="mr-2 h-4 w-4" />
                            Mark Complete
                          </Button>
                        </div>
                      )}

                      {!showMarkReviewed && ticket.agent_remark && (
                        <div className="space-y-1">
                          <p className="text-sm font-medium">Agent Remark</p>
                          <p className="text-sm text-muted-foreground">{ticket.agent_remark}</p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </CollapsibleContent>
              </Card>
            </Collapsible>
          ))
        )}
      </div>
    </ScrollArea>
  );

  // Get tab configuration based on role
  const getTabConfig = () => {
    if (isAgentOrTrainee) {
      return [{ value: 'my-tickets', label: 'My Coaching Hub', tickets: myTickets, showMark: true }];
    }
    if (isSeniorOrCoach) {
      return [
        { value: 'my-tickets', label: 'My Coaching Hub', tickets: myTickets, showMark: true },
        { value: 'small-team', label: 'Team Coaching Hub', tickets: teamTickets, showMark: false },
      ];
    }
    if (isTrainer) {
      return [
        { value: 'my-tickets', label: 'My Coaching Hub', tickets: myTickets, showMark: true },
        { value: 'trainees', label: 'Trainee Coaching Hub', tickets: teamTickets, showMark: false },
      ];
    }
    // Management roles
    return [
      { value: 'my-tickets', label: 'My Coaching Hub', tickets: myTickets, showMark: true },
      { value: 'team-overview', label: 'Team Coaching Overview', tickets: teamTickets, showMark: false },
    ];
  };

  const tabConfig = getTabConfig();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Coaching Hub</h1>
        <p className="text-muted-foreground">Your coaching sessions and performance feedback</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Sessions</CardTitle>
            <AlertCircle className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pendingCount}</div>
            <p className="text-xs text-muted-foreground">Awaiting your review</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <CheckCircle className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completedCount}</div>
            <p className="text-xs text-muted-foreground">Sessions completed</p>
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
                    renderTicketList(tab.tickets, tab.showMark)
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
            renderTicketList(myTickets, true)
          )}
        </CardContent>
      </Card>
      )}

      {/* Miro Process Maps */}
      <MiroBoardViewer />
    </div>
  );
}
