import { useState, useEffect, useRef } from 'react';
import { Heart, Users, Calendar, Clock, CheckCircle, AlertCircle, ChevronDown, ChevronRight, Eye, Play, Pause, Volume2, VolumeX, Award, ClipboardCheck, MessageSquare, FileText, Image as ImageIcon } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { Slider } from '@/components/ui/slider';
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
  audit_id: string | null;
  agent_name?: string;
  completed_at: string | null;
}

interface AuditDetails {
  id: string;
  audio_url: string | null;
  transcript: string | null;
  overall_score: number | null;
  scorecard_data: any;
  remark_screenshot_url: string | null;
  ai_analysis: any;
}

function formatAudioTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function TicketAudioPlayer({ audioUrl }: { audioUrl: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => { setIsPlaying(false); setCurrentTime(0); };
    const onTime = () => setCurrentTime(el.currentTime);
    const onDur = () => setDuration(el.duration || 0);
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);
    el.addEventListener('timeupdate', onTime);
    el.addEventListener('loadedmetadata', onDur);
    el.addEventListener('durationchange', onDur);
    return () => {
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('timeupdate', onTime);
      el.removeEventListener('loadedmetadata', onDur);
      el.removeEventListener('durationchange', onDur);
    };
  }, []);

  const togglePlay = () => {
    if (isPlaying) audioRef.current?.pause();
    else audioRef.current?.play().catch(console.error);
  };

  return (
    <div className="bg-muted/50 rounded-lg p-3">
      <audio ref={audioRef} src={audioUrl} preload="metadata" />
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={togglePlay}>
          {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </Button>
        <span className="text-xs text-muted-foreground tabular-nums shrink-0">{formatAudioTime(currentTime)}</span>
        <div className="flex-1 min-w-0">
          <Slider
            value={[currentTime]}
            max={duration || 1}
            step={0.5}
            onValueChange={([v]) => { if (audioRef.current) audioRef.current.currentTime = v; }}
            className="cursor-pointer"
          />
        </div>
        <span className="text-xs text-muted-foreground tabular-nums shrink-0">{formatAudioTime(duration)}</span>
      </div>
    </div>
  );
}

function ScorecardViewer({ scorecardData }: { scorecardData: any }) {
  if (!scorecardData || typeof scorecardData !== 'object') return null;
  const entries = Object.entries(scorecardData);
  if (entries.length === 0) return null;

  const passed = entries.filter(([, v]: any) => v?.passed === true).length;
  const total = entries.filter(([, v]: any) => v?.passed !== null).length;
  const score = total > 0 ? Math.round((passed / total) * 100) : 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Scorecard Summary</span>
        <span className={`text-lg font-bold ${score >= 75 ? 'text-green-600' : score >= 50 ? 'text-yellow-600' : 'text-red-600'}`}>
          {score}%
        </span>
      </div>
      <Progress value={score} className="h-2" />
      <p className="text-xs text-muted-foreground">{passed} of {total} items passed</p>
      <div className="grid grid-cols-2 gap-2">
        {entries.map(([key, val]: any) => (
          <div key={key} className={`text-xs p-2 rounded ${val?.passed === true ? 'bg-green-50 text-green-700 dark:bg-green-950/30 dark:text-green-400' : val?.passed === false ? 'bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400' : 'bg-muted text-muted-foreground'}`}>
            {val?.passed === true ? 'Pass' : val?.passed === false ? 'Fail' : 'N/A'}
            {val?.notes && <span className="block text-xs opacity-70 mt-0.5 truncate">{val.notes}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function CoachingHub() {
  const { role } = useAuth();
  const { logAction } = useAuditLog();
  const [myTickets, setMyTickets] = useState<CoachingTicket[]>([]);
  const [teamTickets, setTeamTickets] = useState<CoachingTicket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedTicket, setExpandedTicket] = useState<string | null>(null);
  const [auditDetailsMap, setAuditDetailsMap] = useState<Record<string, AuditDetails>>({});
  const [remarkInputs, setRemarkInputs] = useState<Record<string, string>>({});
  const [submittingRemark, setSubmittingRemark] = useState<string | null>(null);

  // Role-based access logic
  const isAgentOrTrainee = ['agent', 'trainee'].includes(role);
  const isSeniorOrCoach = ['senior_agent', 'coach'].includes(role);
  const isTrainer = role === 'trainer';
  const isManagement = ['team_leader', 'quality', 'operation_manager', 'business_line_manager', 'admin', 'lnd_management'].includes(role);

  useEffect(() => {
    fetchTickets();
  }, [role]);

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
      setMyTickets(receivedData || []);

      // Team/hierarchy tickets based on role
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
  };

  // Fetch audit details when a ticket with audit_id is expanded
  const fetchAuditDetails = async (auditId: string) => {
    if (auditDetailsMap[auditId]) return; // Already loaded
    try {
      const { data, error } = await supabase
        .from('call_audits')
        .select('id, audio_url, transcript, overall_score, scorecard_data, remark_screenshot_url, ai_analysis')
        .eq('id', auditId)
        .single();
      if (!error && data) {
        setAuditDetailsMap(prev => ({ ...prev, [auditId]: data as AuditDetails }));
      }
    } catch (err) {
      console.error('Error fetching audit details:', err);
    }
  };

  const handleExpandTicket = (ticketId: string, auditId: string | null) => {
    const isOpen = expandedTicket === ticketId;
    setExpandedTicket(isOpen ? null : ticketId);
    if (!isOpen && auditId) {
      fetchAuditDetails(auditId);
    }
  };

  const handleMarkComplete = async (ticketId: string) => {
    try {
      const remarkText = remarkInputs[ticketId];

      // Update status from pending/scheduled to completed
      const updateData: any = {
        status: 'completed',
        completed_at: new Date().toISOString(),
      };

      // If the user added a remark, store it in action_items as an agent remark
      if (remarkText?.trim()) {
        const ticket = myTickets.find(t => t.id === ticketId);
        const existingItems = Array.isArray(ticket?.action_items) ? ticket.action_items : [];
        updateData.action_items = [...existingItems, {
          id: crypto.randomUUID(),
          action: `Agent Remark: ${remarkText.trim()}`,
          due_in_days: 0,
          measurable_outcome: 'Agent acknowledgment',
          is_agent_remark: true,
          remark_date: new Date().toISOString(),
        }];
      }

      const { error } = await supabase
        .from('coaching_tickets')
        .update(updateData)
        .eq('id', ticketId);

      if (error) throw error;

      logAction('complete_coaching', `Marked coaching ticket as complete`, 'coaching_ticket', ticketId);
      toast.success('Coaching ticket marked as complete');
      setRemarkInputs(prev => ({ ...prev, [ticketId]: '' }));
      fetchTickets();
    } catch (error) {
      console.error('Error updating ticket:', error);
      toast.error('Failed to update ticket');
    }
  };

  const handleSubmitRemark = async (ticketId: string) => {
    const remarkText = remarkInputs[ticketId];
    if (!remarkText?.trim()) return;

    setSubmittingRemark(ticketId);
    try {
      const ticket = myTickets.find(t => t.id === ticketId);
      const existingItems = Array.isArray(ticket?.action_items) ? ticket.action_items : [];

      const { error } = await supabase
        .from('coaching_tickets')
        .update({
          action_items: [...existingItems, {
            id: crypto.randomUUID(),
            action: `Agent Remark: ${remarkText.trim()}`,
            due_in_days: 0,
            measurable_outcome: 'Agent acknowledgment',
            is_agent_remark: true,
            remark_date: new Date().toISOString(),
          }],
        })
        .eq('id', ticketId);

      if (error) throw error;
      toast.success('Remark added successfully');
      setRemarkInputs(prev => ({ ...prev, [ticketId]: '' }));
      fetchTickets();
    } catch (error) {
      console.error('Error adding remark:', error);
      toast.error('Failed to add remark');
    } finally {
      setSubmittingRemark(null);
    }
  };

  const openTickets = myTickets.filter((t) => t.status !== 'completed');
  const closedTickets = myTickets.filter((t) => t.status === 'completed');
  const pendingCount = openTickets.length;
  const completedCount = closedTickets.length;
  const totalMinutes = openTickets.reduce((sum, t) => sum + (t.coaching_minutes || 0), 0);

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

  const renderTicketList = (tickets: CoachingTicket[], showMarkComplete: boolean) => (
    <ScrollArea className="h-[600px]">
      <div className="space-y-3 pr-4">
        {tickets.length === 0 ? (
          <p className="text-muted-foreground text-center py-8">
            No coaching tickets found.
          </p>
        ) : (
          tickets.map((ticket) => {
            const auditDetails = ticket.audit_id ? auditDetailsMap[ticket.audit_id] : null;
            const overallScore = auditDetails?.overall_score ?? null;

            return (
              <Collapsible
                key={ticket.id}
                open={expandedTicket === ticket.id}
                onOpenChange={() => handleExpandTicket(ticket.id, ticket.audit_id)}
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
                              {overallScore !== null && ` • Score: ${overallScore}%`}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {overallScore !== null && (
                            <span className={`text-sm font-bold ${overallScore >= 75 ? 'text-green-600' : overallScore >= 50 ? 'text-yellow-600' : 'text-red-600'}`}>
                              {overallScore}%
                            </span>
                          )}
                          <Badge variant="outline" className={statusColors[ticket.status]}>
                            {ticket.status === 'completed' ? 'closed' : 'open'}
                          </Badge>
                        </div>
                      </div>
                    </CardContent>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent className="pt-0 pb-4 px-4">
                      <div className="border-t pt-4 space-y-4">
                        {/* Quality Score Banner */}
                        {overallScore !== null && (
                          <Card className="bg-gradient-to-r from-primary/10 to-primary/5">
                            <CardContent className="p-3">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <Award className="h-5 w-5 text-primary" />
                                  <span className="text-sm font-medium">Quality Score</span>
                                </div>
                                <span className={`text-xl font-bold ${overallScore >= 75 ? 'text-green-600' : overallScore >= 50 ? 'text-yellow-600' : 'text-red-600'}`}>
                                  {overallScore}%
                                </span>
                              </div>
                              <Progress value={overallScore} className="h-1.5 mt-2" />
                            </CardContent>
                          </Card>
                        )}

                        {/* Audio Player */}
                        {auditDetails?.audio_url && (
                          <div>
                            <p className="text-sm font-medium mb-2 flex items-center gap-2">
                              <Volume2 className="h-4 w-4" /> Call Recording
                            </p>
                            <TicketAudioPlayer audioUrl={auditDetails.audio_url} />
                          </div>
                        )}

                        {/* Scorecard Details */}
                        {auditDetails?.scorecard_data && (
                          <div>
                            <p className="text-sm font-medium mb-2 flex items-center gap-2">
                              <ClipboardCheck className="h-4 w-4" /> Quality Scorecard
                            </p>
                            <ScorecardViewer scorecardData={auditDetails.scorecard_data} />
                          </div>
                        )}

                        {/* Screenshot */}
                        {auditDetails?.remark_screenshot_url && (
                          <div>
                            <p className="text-sm font-medium mb-2 flex items-center gap-2">
                              <ImageIcon className="h-4 w-4" /> Remark Screenshot
                            </p>
                            <img
                              src={auditDetails.remark_screenshot_url}
                              alt="Remark Screenshot"
                              className="w-full max-w-md rounded-lg border"
                            />
                          </div>
                        )}

                        {/* Coaching Points */}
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

                        {/* Action Items */}
                        {Array.isArray(ticket.action_items) && ticket.action_items.length > 0 && (
                          <div>
                            <p className="text-sm font-medium mb-2">Action Items</p>
                            <div className="space-y-2">
                              {ticket.action_items.map((item: any, idx: number) => (
                                <div key={idx} className={`flex items-start gap-2 text-sm ${item.is_agent_remark ? 'bg-blue-50 dark:bg-blue-950/30 p-2 rounded' : ''}`}>
                                  <span className="text-primary font-bold">{idx + 1}.</span>
                                  <div>
                                    <p>{item.action}</p>
                                    <p className="text-xs text-muted-foreground">
                                      {item.is_agent_remark
                                        ? `Added: ${item.remark_date ? format(new Date(item.remark_date), 'MMM d, yyyy') : ''}`
                                        : `Due in ${item.due_in_days} days${item.measurable_outcome ? ` • ${item.measurable_outcome}` : ''}`
                                      }
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Agent Remark Input */}
                        {showMarkComplete && ticket.status !== 'completed' && (
                          <div className="space-y-3 border-t pt-4">
                            <div>
                              <p className="text-sm font-medium mb-2 flex items-center gap-2">
                                <MessageSquare className="h-4 w-4" /> Add Your Remark
                              </p>
                              <Textarea
                                placeholder="Add your acknowledgment or feedback here..."
                                value={remarkInputs[ticket.id] || ''}
                                onChange={(e) => setRemarkInputs(prev => ({ ...prev, [ticket.id]: e.target.value }))}
                                className="min-h-[80px]"
                              />
                              {remarkInputs[ticket.id]?.trim() && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="mt-2"
                                  disabled={submittingRemark === ticket.id}
                                  onClick={() => handleSubmitRemark(ticket.id)}
                                >
                                  <MessageSquare className="h-3 w-3 mr-1" />
                                  {submittingRemark === ticket.id ? 'Saving...' : 'Save Remark'}
                                </Button>
                              )}
                            </div>

                            <Button
                              variant="default"
                              size="sm"
                              className="w-full"
                              onClick={() => handleMarkComplete(ticket.id)}
                            >
                              <CheckCircle className="mr-2 h-4 w-4" />
                              Mark Complete
                            </Button>
                          </div>
                        )}

                        {/* Completed info */}
                        {ticket.status === 'completed' && ticket.completed_at && (
                          <div className="text-xs text-muted-foreground border-t pt-3">
                            Completed on {format(new Date(ticket.completed_at), 'MMM d, yyyy h:mm a')}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            );
          })
        )}
      </div>
    </ScrollArea>
  );

  // Get tab configuration based on role
  const getTabConfig = () => {
    if (isAgentOrTrainee) {
      return [
        { value: 'open-tickets', label: 'Open Coaching', tickets: openTickets, showMark: true },
        { value: 'closed-tickets', label: 'Closed Coaching', tickets: closedTickets, showMark: false },
      ];
    }
    if (isSeniorOrCoach) {
      return [
        { value: 'open-tickets', label: 'Open Coaching', tickets: openTickets, showMark: true },
        { value: 'closed-tickets', label: 'Closed Coaching', tickets: closedTickets, showMark: false },
        { value: 'small-team', label: 'Team Coaching Hub', tickets: teamTickets, showMark: false },
      ];
    }
    if (isTrainer) {
      return [
        { value: 'open-tickets', label: 'Open Coaching', tickets: openTickets, showMark: true },
        { value: 'closed-tickets', label: 'Closed Coaching', tickets: closedTickets, showMark: false },
        { value: 'trainees', label: 'Trainee Coaching Hub', tickets: teamTickets, showMark: false },
      ];
    }
    // Management roles
    return [
      { value: 'open-tickets', label: 'Open Coaching', tickets: openTickets, showMark: true },
      { value: 'closed-tickets', label: 'Closed Coaching', tickets: closedTickets, showMark: false },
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
            <CardTitle className="text-sm font-medium">Open Sessions</CardTitle>
            <AlertCircle className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pendingCount}</div>
            <p className="text-xs text-muted-foreground">Awaiting your review</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Closed</CardTitle>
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

      <Tabs defaultValue={tabConfig[0].value} className="space-y-4">
        <TabsList>
          {tabConfig.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>
              {tab.label}
              {tab.value === 'open-tickets' && pendingCount > 0 && (
                <Badge variant="secondary" className="ml-2 h-5 w-5 p-0 text-xs flex items-center justify-center rounded-full">{pendingCount}</Badge>
              )}
            </TabsTrigger>
          ))}
        </TabsList>

        {tabConfig.map((tab) => (
          <TabsContent key={tab.value} value={tab.value}>
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle>{tab.label}</CardTitle>
                <CardDescription>
                  {tab.value === 'open-tickets'
                    ? 'Active coaching tickets awaiting your review and completion'
                    : tab.value === 'closed-tickets'
                    ? 'Completed coaching sessions'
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

      {/* Miro Process Maps */}
      <MiroBoardViewer />
    </div>
  );
}
