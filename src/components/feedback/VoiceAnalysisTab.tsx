import React, { useState, useEffect } from 'react';
import { Brain, TrendingUp, AlertTriangle, User, Filter, Volume2 } from 'lucide-react';
import { TextToSpeechButton } from '@/components/shared/TextToSpeechButton';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell } from 'recharts';

interface VoiceBehaviorRecord {
  id: string;
  agent_crm_name: string | null;
  call_type: string | null;
  customer_name: string | null;
  student_id: string | null;
  service_satisfaction_score: number | null;
  platform_satisfaction_score: number | null;
  overall_experience_score: number | null;
  risk_classification: string | null;
  churn_risk: string | null;
  customer_behavior_type: string | null;
  customer_emotion_summary: string | null;
  agent_warmth_score: number | null;
  agent_patience_score: number | null;
  agent_professionalism_score: number | null;
  agent_proactiveness_score: number | null;
  agent_attitude_summary: string | null;
  ai_report_summary: string | null;
  ai_recommendations: any[];
  verbatim_feedback: any[];
  analyzed_at: string | null;
}

const RISK_COLORS: Record<string, string> = {
  high: 'bg-destructive/10 text-destructive border-destructive/20',
  medium: 'bg-warning/10 text-warning border-warning/20',
  low: 'bg-success/10 text-success border-success/20',
};

const BEHAVIOR_COLORS = ['hsl(var(--primary))', 'hsl(var(--secondary))', 'hsl(var(--warning))', 'hsl(var(--destructive))', 'hsl(var(--accent))'];

export function VoiceAnalysisTab() {
  const [analyses, setAnalyses] = useState<VoiceBehaviorRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterCrm, setFilterCrm] = useState('');
  const [filterRisk, setFilterRisk] = useState('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    fetchAnalyses();
  }, []);

  const fetchAnalyses = async () => {
    try {
      const { data, error } = await supabase
        .from('voice_behavior_analysis')
        .select('*')
        .order('analyzed_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      setAnalyses((data || []).map(d => ({
        ...d,
        ai_recommendations: (d.ai_recommendations as any[]) || [],
        verbatim_feedback: (d.verbatim_feedback as any[]) || [],
      })));
    } catch (error) {
      console.error('Error fetching voice analyses:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filtered = analyses.filter(a => {
    if (filterCrm && !a.agent_crm_name?.toLowerCase().includes(filterCrm.toLowerCase())) return false;
    if (filterRisk !== 'all' && a.risk_classification !== filterRisk) return false;
    return true;
  });

  // Summary stats
  const avgService = filtered.length > 0 
    ? Math.round(filtered.reduce((s, a) => s + (a.service_satisfaction_score || 0), 0) / filtered.length) : 0;
  const avgPlatform = filtered.length > 0 
    ? Math.round(filtered.reduce((s, a) => s + (a.platform_satisfaction_score || 0), 0) / filtered.length) : 0;
  const avgOverall = filtered.length > 0 
    ? Math.round(filtered.reduce((s, a) => s + (a.overall_experience_score || 0), 0) / filtered.length) : 0;

  // Behavior distribution
  const behaviorDist = filtered.reduce((acc: Record<string, number>, a) => {
    const type = a.customer_behavior_type || 'unknown';
    acc[type] = (acc[type] || 0) + 1;
    return acc;
  }, {});
  const pieData = Object.entries(behaviorDist).map(([name, value]) => ({ name, value }));

  // Agent breakdown
  const agentMap = filtered.reduce((acc: Record<string, { service: number; platform: number; count: number }>, a) => {
    const name = a.agent_crm_name || 'Unknown';
    if (!acc[name]) acc[name] = { service: 0, platform: 0, count: 0 };
    acc[name].service += a.service_satisfaction_score || 0;
    acc[name].platform += a.platform_satisfaction_score || 0;
    acc[name].count += 1;
    return acc;
  }, {});
  const agentData = Object.entries(agentMap).map(([name, d]) => ({
    name: name.length > 12 ? name.slice(0, 12) + '...' : name,
    service: Math.round(d.service / d.count),
    platform: Math.round(d.platform / d.count),
  }));

  const getScoreColor = (score: number) => {
    if (score >= 75) return 'text-green-600';
    if (score >= 50) return 'text-yellow-600';
    return 'text-red-600';
  };

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Avg Service Score</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getScoreColor(avgService)}`}>{avgService}%</div>
            <Progress value={avgService} className="h-1.5 mt-2" />
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Avg Platform Score</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getScoreColor(avgPlatform)}`}>{avgPlatform}%</div>
            <Progress value={avgPlatform} className="h-1.5 mt-2" />
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Avg Overall</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getScoreColor(avgOverall)}`}>{avgOverall}%</div>
            <Progress value={avgOverall} className="h-1.5 mt-2" />
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Analyses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{filtered.length}</div>
            <p className="text-xs text-muted-foreground">Total analyzed calls</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Agent Satisfaction Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            {agentData.length > 0 ? (
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={agentData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="name" className="text-xs" />
                    <YAxis domain={[0, 100]} className="text-xs" />
                    <Tooltip />
                    <Bar dataKey="service" fill="hsl(var(--primary))" name="Service" />
                    <Bar dataKey="platform" fill="hsl(var(--secondary))" name="Platform" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-muted-foreground text-center py-16">No data yet</p>
            )}
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Customer Behavior Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {pieData.length > 0 ? (
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={85} paddingAngle={5} dataKey="value" label>
                      {pieData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={BEHAVIOR_COLORS[index % BEHAVIOR_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-muted-foreground text-center py-16">No data yet</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Volume2 className="h-4 w-4" /> Voice Behavior Analyses
          </CardTitle>
          <div className="flex gap-3 mt-2">
            <Input
              placeholder="Filter by CRM name..."
              value={filterCrm}
              onChange={(e) => setFilterCrm(e.target.value)}
              className="max-w-xs"
            />
            <Select value={filterRisk} onValueChange={setFilterRisk}>
              <SelectTrigger className="w-36">
                <SelectValue placeholder="Risk Level" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Risks</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground text-center py-8">Loading...</p>
          ) : filtered.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No voice analyses found</p>
          ) : (
            <ScrollArea className="h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Agent CRM</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Student ID</TableHead>
                    <TableHead>Service</TableHead>
                    <TableHead>Platform</TableHead>
                    <TableHead>Overall</TableHead>
                    <TableHead>Risk</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map(a => (
                    <React.Fragment key={a.id}>
                      <TableRow
                        className="cursor-pointer hover:bg-accent/50"
                        onClick={() => setExpandedId(expandedId === a.id ? null : a.id)}
                      >
                        <TableCell className="font-medium">{a.agent_crm_name || '—'}</TableCell>
                        <TableCell>{a.customer_name || '—'}</TableCell>
                        <TableCell className="font-mono text-xs">{a.student_id || '—'}</TableCell>
                        <TableCell className={getScoreColor(a.service_satisfaction_score || 0)}>
                          {a.service_satisfaction_score || 0}%
                        </TableCell>
                        <TableCell className={getScoreColor(a.platform_satisfaction_score || 0)}>
                          {a.platform_satisfaction_score || 0}%
                        </TableCell>
                        <TableCell className={`font-bold ${getScoreColor(a.overall_experience_score || 0)}`}>
                          {a.overall_experience_score || 0}%
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={RISK_COLORS[a.risk_classification || 'low']}>
                            {a.risk_classification || 'low'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {a.analyzed_at ? format(new Date(a.analyzed_at), 'MMM d, h:mm a') : '—'}
                        </TableCell>
                      </TableRow>
                      {expandedId === a.id && (
                        <TableRow key={`${a.id}-detail`}>
                          <TableCell colSpan={8} className="bg-muted/30 p-4">
                            <div className="grid md:grid-cols-2 gap-4">
                              <div>
                                <h4 className="font-medium text-sm mb-2">Agent Attitude</h4>
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                  <div>Warmth: <span className="font-bold">{a.agent_warmth_score}%</span></div>
                                  <div>Patience: <span className="font-bold">{a.agent_patience_score}%</span></div>
                                  <div>Professionalism: <span className="font-bold">{a.agent_professionalism_score}%</span></div>
                                  <div>Proactiveness: <span className="font-bold">{a.agent_proactiveness_score}%</span></div>
                                </div>
                                {a.agent_attitude_summary && (
                                  <p className="text-xs text-muted-foreground mt-2">{a.agent_attitude_summary}</p>
                                )}
                              </div>
                              <div>
                                <h4 className="font-medium text-sm mb-2">Customer Behavior</h4>
                                <Badge variant="outline" className="mb-2">{a.customer_behavior_type}</Badge>
                                {a.customer_emotion_summary && (
                                  <p className="text-xs text-muted-foreground">{a.customer_emotion_summary}</p>
                                )}
                              </div>
                              {a.ai_report_summary && (
                                <div className="col-span-2">
                                  <div className="flex items-center gap-2 mb-1">
                                    <h4 className="font-medium text-sm">AI Report</h4>
                                    <TextToSpeechButton text={a.ai_report_summary} size="sm" />
                                  </div>
                                  <p className="text-xs text-muted-foreground">{a.ai_report_summary}</p>
                                </div>
                              )}
                              {a.verbatim_feedback.length > 0 && (
                                <div className="col-span-2">
                                  <h4 className="font-medium text-sm mb-1">Customer Quotes</h4>
                                  <div className="space-y-1">
                                    {a.verbatim_feedback.slice(0, 3).map((v: any, i: number) => (
                                      <p key={i} className={`text-xs p-2 rounded ${
                                        v.sentiment === 'positive' ? 'bg-success/10' :
                                        v.sentiment === 'negative' ? 'bg-destructive/10' : 'bg-muted'
                                      }`}>
                                        "{v.quote}" <span className="text-muted-foreground">— {v.topic}</span>
                                      </p>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
