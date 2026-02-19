import { useState, useEffect } from 'react';
import { History, Search, Filter, Download, Calendar, User, Star, FileText, Heart, Trash2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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

interface AuditRecord {
  id: string;
  agent_id: string;
  auditor_id: string;
  status: string;
  overall_score: number | null;
  created_at: string;
  agent_name?: string;
  auditor_name?: string;
  source?: 'supabase' | 'monitor';
  duration_seconds?: number | null;
}

interface ClosedCoachingTicket {
  id: string;
  agent_id: string;
  status: string;
  completed_at: string | null;
  coaching_minutes: number | null;
  created_at: string;
}

export default function AuditHistory() {
  const { role } = useAuth();
  const [audits, setAudits] = useState<AuditRecord[]>([]);
  const [closedCoaching, setClosedCoaching] = useState<ClosedCoachingTicket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterScore, setFilterScore] = useState('all');

  // Role-based access - Senior+ only
  const isSeniorOrCoach = ['senior_agent', 'coach'].includes(role);
  const isManagement = ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'quality', 'trainer'].includes(role);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // Fetch audits based on role (RLS handles filtering)
      const { data: auditData, error: auditError } = await supabase
        .from('call_audits')
        .select('*')
        .in('status', ['completed', 'submitted'])
        .order('created_at', { ascending: false });

      if (auditError) throw auditError;
      const supabaseAudits = (auditData || []).map((audit) => ({ ...audit, source: 'supabase' as const }));

      let monitorAudits: AuditRecord[] = [];
      try {
        const response = await fetch('/api/audit/history/list');
        if (response.ok) {
          const payload = await response.json();
          monitorAudits = (payload.history || []).map((entry: any) => {
            const status = entry.status === 'ready' ? 'completed' : entry.status || 'completed';
            const createdAt = entry.closedAt || entry.readyAt || entry.createdAt || new Date().toISOString();
            return {
              id: entry.sessionId || entry.id || crypto.randomUUID(),
              agent_id: entry.agentId || 'monitor',
              auditor_id: entry.auditorId || 'monitor',
              status,
              overall_score: entry.overallScore ?? null,
              created_at: createdAt,
              agent_name: entry.agentName,
              auditor_name: entry.auditorName,
              duration_seconds: entry.durationSeconds ?? null,
              source: 'monitor' as const,
            };
          });
        }
      } catch (error) {
        console.error('Error fetching monitor history:', error);
      }

      const combinedAudits = [...monitorAudits, ...supabaseAudits].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      setAudits(combinedAudits);

      // Fetch closed coaching tickets
      const { data: coachingData, error: coachingError } = await supabase
        .from('coaching_tickets')
        .select('*')
        .eq('status', 'completed')
        .order('completed_at', { ascending: false });

      if (coachingError) throw coachingError;
      setClosedCoaching(coachingData || []);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteAudit = async (auditId: string) => {
    try {
      const { error } = await supabase
        .from('call_audits')
        .delete()
        .eq('id', auditId);
      
      if (error) throw error;
      toast.success('Audit record deleted');
      fetchData();
    } catch (error) {
      console.error('Error deleting audit:', error);
      toast.error('Failed to delete audit');
    }
  };

  const handleDeleteCoaching = async (coachingId: string) => {
    try {
      const { error } = await supabase
        .from('coaching_tickets')
        .delete()
        .eq('id', coachingId);
      
      if (error) throw error;
      toast.success('Coaching record deleted');
      fetchData();
    } catch (error) {
      console.error('Error deleting coaching:', error);
      toast.error('Failed to delete coaching');
    }
  };

  const filteredAudits = audits.filter((audit) => {
    const matchesStatus = filterStatus === 'all' || audit.status === filterStatus;
    let matchesScore = true;
    if (filterScore === 'high') matchesScore = (audit.overall_score || 0) >= 80;
    if (filterScore === 'medium') matchesScore = (audit.overall_score || 0) >= 60 && (audit.overall_score || 0) < 80;
    if (filterScore === 'low') matchesScore = (audit.overall_score || 0) < 60;
    return matchesStatus && matchesScore;
  });

  const statusColors: Record<string, string> = {
    draft: 'bg-muted text-muted-foreground border-muted',
    completed: 'bg-success/10 text-success border-success/20',
    submitted: 'bg-secondary/10 text-secondary border-secondary/20',
  };

  const getScoreColor = (score: number | null) => {
    if (!score) return 'text-muted-foreground';
    if (score >= 80) return 'text-success';
    if (score >= 60) return 'text-warning';
    return 'text-destructive';
  };

  const totalAudits = audits.length;
  const scoredAudits = audits.filter((a) => typeof a.overall_score === 'number');
  const avgScore = scoredAudits.length > 0
    ? Math.round(scoredAudits.reduce((sum, a) => sum + (a.overall_score || 0), 0) / scoredAudits.length)
    : 0;
  const completedAudits = audits.filter((a) => a.status === 'completed').length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Audit History</h1>
          <p className="text-muted-foreground">Review closed audits and coaching sessions</p>
        </div>
        <Button variant="outline" className="shadow-sm">
          <Download className="mr-2 h-4 w-4" />
          Export
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Audits</CardTitle>
            <History className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalAudits}</div>
            <p className="text-xs text-muted-foreground">All time</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Average Score</CardTitle>
            <Star className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getScoreColor(avgScore)}`}>{avgScore}%</div>
            <p className="text-xs text-muted-foreground">Quality average</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed Audits</CardTitle>
            <FileText className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completedAudits}</div>
            <p className="text-xs text-muted-foreground">Finalized</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Closed Coaching</CardTitle>
            <Heart className="h-4 w-4 text-secondary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{closedCoaching.length}</div>
            <p className="text-xs text-muted-foreground">Sessions completed</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle>Search & Filter</CardTitle>
          <CardDescription>Find specific audit entries</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search audits..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="submitted">Submitted</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterScore} onValueChange={setFilterScore}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Score Range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Scores</SelectItem>
                <SelectItem value="high">High (80%+)</SelectItem>
                <SelectItem value="medium">Medium (60-79%)</SelectItem>
                <SelectItem value="low">Low (&lt;60%)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Tabs for Audits and Coaching */}
      <Tabs defaultValue="audits" className="space-y-4">
        <TabsList>
          <TabsTrigger value="audits">Closed Audits</TabsTrigger>
          <TabsTrigger value="coaching">Closed Coaching</TabsTrigger>
        </TabsList>

        <TabsContent value="audits">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Audit Records</CardTitle>
              <CardDescription>{filteredAudits.length} audits found</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <p className="text-muted-foreground text-center py-8">Loading audits...</p>
              ) : filteredAudits.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No audits found</p>
              ) : (
                <ScrollArea className="h-[400px]">
                  <div className="space-y-3 pr-4">
                    {filteredAudits.map((audit) => (
                      <div
                        key={audit.id}
                        className="flex items-center justify-between p-4 border rounded-xl hover:bg-muted/50 transition-colors shadow-sm"
                      >
                        <div className="flex items-center gap-4">
                          <div className={`text-2xl font-bold w-16 ${getScoreColor(audit.overall_score)}`}>
                            {audit.overall_score ? `${audit.overall_score}%` : '--'}
                          </div>
                          <div>
                            <p className="font-medium">
                              Audit #{audit.id.slice(0, 8)}
                            </p>
                            <p className="text-sm text-muted-foreground flex items-center gap-2">
                              <Calendar className="h-3 w-3" />
                              {format(new Date(audit.created_at), 'MMM d, yyyy h:mm a')}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className={statusColors[audit.status]}>
                            {audit.status}
                          </Badge>
                          <Button variant="outline" size="sm">View Details</Button>
                          {role === 'admin' && audit.source === 'supabase' && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="sm">
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete Audit</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will permanently delete this audit record. Are you sure?
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => handleDeleteAudit(audit.id)}>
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
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="coaching">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Closed Coaching Sessions</CardTitle>
              <CardDescription>{closedCoaching.length} sessions completed</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <p className="text-muted-foreground text-center py-8">Loading...</p>
              ) : closedCoaching.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No closed coaching sessions</p>
              ) : (
                <ScrollArea className="h-[400px]">
                  <div className="space-y-3 pr-4">
                    {closedCoaching.map((coaching) => (
                      <div
                        key={coaching.id}
                        className="flex items-center justify-between p-4 border rounded-xl hover:bg-muted/50 transition-colors shadow-sm"
                      >
                        <div className="flex items-center gap-4">
                          <Heart className="h-5 w-5 text-secondary" />
                          <div>
                            <p className="font-medium">
                              Coaching #{coaching.id.slice(0, 8)}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {coaching.coaching_minutes || 0} minutes • Completed {coaching.completed_at ? format(new Date(coaching.completed_at), 'MMM d, yyyy') : 'N/A'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="bg-success/10 text-success border-success/20">
                            Completed
                          </Badge>
                          <Button variant="outline" size="sm">View Details</Button>
                          {role === 'admin' && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="sm">
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete Coaching</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will permanently delete this coaching record. Are you sure?
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => handleDeleteCoaching(coaching.id)}>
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
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
