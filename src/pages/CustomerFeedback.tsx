import { useState, useEffect } from 'react';
import { MessageSquare, Star, TrendingUp, Users, ThumbsUp, ThumbsDown, Brain, FileText, AlertTriangle, Download, Play, Loader2, Volume2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, BarChart, Bar } from 'recharts';
import { useAuditLog } from '@/hooks/useAuditLog';
import { VoiceAnalysisTab } from '@/components/feedback/VoiceAnalysisTab';

interface FeedbackRecord {
  id: string;
  rating: number | null;
  nps_score: number | null;
  feedback_text: string | null;
  created_at: string;
  customer_name?: string;
  agent_name?: string;
}

interface SentimentAnalysis {
  id: string;
  customer_id: string;
  call_id: string;
  frustration_moments: any[];
  root_causes: any[];
  recommendations: any[];
  severity_level: string;
  analyzed_at: string;
}

interface CallForAnalysis {
  id: string;
  agent_id: string;
  customer_id: string | null;
  transcription: string | null;
  started_at: string;
  status: string;
}

const ROOT_CAUSE_COLORS = ['hsl(var(--primary))', 'hsl(var(--secondary))', 'hsl(var(--warning))', 'hsl(var(--destructive))', 'hsl(var(--accent))'];

export default function CustomerFeedback() {
  const { role } = useAuth();
  const { logAction } = useAuditLog();
  const [feedback, setFeedback] = useState<FeedbackRecord[]>([]);
  const [analyses, setAnalyses] = useState<SentimentAnalysis[]>([]);
  const [pendingCalls, setPendingCalls] = useState<CallForAnalysis[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [analyzingCallId, setAnalyzingCallId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [viewingAnalysis, setViewingAnalysis] = useState<SentimentAnalysis | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // Fetch feedback
      const { data: feedbackData, error: feedbackError } = await supabase
        .from('customer_feedback')
        .select(`*, customers(name), calls(agent_id)`)
        .order('created_at', { ascending: false });

      if (feedbackError) throw feedbackError;
      setFeedback(feedbackData?.map((f) => ({
        ...f,
        customer_name: (f.customers as any)?.name,
      })) || []);

      // Fetch sentiment analyses
      const { data: analysisData, error: analysisError } = await supabase
        .from('customer_sentiment_analysis')
        .select('*')
        .order('analyzed_at', { ascending: false });

      if (!analysisError && analysisData) {
        setAnalyses(analysisData.map(a => ({
          ...a,
          frustration_moments: (a.frustration_moments as any[]) || [],
          root_causes: (a.root_causes as any[]) || [],
          recommendations: (a.recommendations as any[]) || [],
        })));
      }

      // Fetch calls with transcriptions for analysis queue
      const { data: callsData, error: callsError } = await supabase
        .from('calls')
        .select('*')
        .eq('status', 'completed')
        .not('transcription', 'is', null)
        .order('started_at', { ascending: false })
        .limit(50);

      if (!callsError) {
        setPendingCalls(callsData || []);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnalyzeCall = async (call: CallForAnalysis) => {
    if (!call.transcription) {
      toast.error('No transcription available for analysis');
      return;
    }

    setAnalyzingCallId(call.id);
    try {
      const { data, error } = await supabase.functions.invoke('analyze-customer-sentiment', {
        body: {
          callId: call.id,
          transcription: call.transcription,
          customerId: call.customer_id,
        },
      });

      if (error) throw error;

      logAction('analyze_sentiment', `Analyzed sentiment for call ${call.id.slice(0, 8)}`, 'call', call.id);
      toast.success('Analysis complete');
      fetchData();
    } catch (error) {
      console.error('Error analyzing call:', error);
      toast.error('Failed to analyze call');
    } finally {
      setAnalyzingCallId(null);
    }
  };

  const handleExportReport = async () => {
    setIsExporting(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-excel-report', {
        body: {
          reportType: 'customer_feedback',
          feedbackCount: feedback.length,
          analysisCount: analyses.length,
          csatScore,
          npsScore,
        },
      });

      if (error) throw error;

      if (data?.url) {
        window.open(data.url, '_blank', 'noopener,noreferrer');
      }
      logAction('export_feedback_report', `Exported feedback report (${feedback.length} records)`, 'report');
      toast.success('Report exported successfully');
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export report');
    } finally {
      setIsExporting(false);
    }
  };

  // Calculate CSAT (percentage of ratings 4-5)
  const ratingsWithValues = feedback.filter((f) => f.rating !== null);
  const satisfiedCount = ratingsWithValues.filter((f) => (f.rating || 0) >= 4).length;
  const csatScore = ratingsWithValues.length > 0 ? Math.round((satisfiedCount / ratingsWithValues.length) * 100) : 0;

  // Calculate NPS
  const npsWithValues = feedback.filter((f) => f.nps_score !== null);
  const promoters = npsWithValues.filter((f) => (f.nps_score || 0) >= 9).length;
  const detractors = npsWithValues.filter((f) => (f.nps_score || 0) <= 6).length;
  const npsScore = npsWithValues.length > 0 ? Math.round(((promoters - detractors) / npsWithValues.length) * 100) : 0;

  // Average rating
  const avgRating = ratingsWithValues.length > 0
    ? (ratingsWithValues.reduce((sum, f) => sum + (f.rating || 0), 0) / ratingsWithValues.length).toFixed(1)
    : '0.0';

  // Root cause distribution from analyses
  const rootCauseData = analyses.reduce((acc: Record<string, number>, analysis) => {
    (analysis.root_causes || []).forEach((cause: any) => {
      const category = cause.category || 'Other';
      acc[category] = (acc[category] || 0) + 1;
    });
    return acc;
  }, {});

  const pieData = Object.entries(rootCauseData).map(([name, value]) => ({ name, value }));

  // Trend data
  const trendData = [
    { date: 'Mon', csat: 85, nps: 42 },
    { date: 'Tue', csat: 88, nps: 45 },
    { date: 'Wed', csat: 82, nps: 38 },
    { date: 'Thu', csat: 90, nps: 50 },
    { date: 'Fri', csat: 87, nps: 44 },
    { date: 'Sat', csat: 91, nps: 52 },
    { date: 'Sun', csat: csatScore || 88, nps: npsScore || 45 },
  ];

  const getRatingColor = (rating: number) => {
    if (rating >= 4) return 'text-success';
    if (rating >= 3) return 'text-warning';
    return 'text-destructive';
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'high': return 'bg-destructive/10 text-destructive border-destructive/20';
      case 'medium': return 'bg-warning/10 text-warning border-warning/20';
      default: return 'bg-success/10 text-success border-success/20';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Customer Feedback Analysis</h1>
          <p className="text-muted-foreground">AI-powered sentiment analysis and root cause detection</p>
        </div>
        <Button variant="outline" className="shadow-sm" onClick={handleExportReport} disabled={isExporting}>
          {isExporting ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Download className="mr-2 h-4 w-4" />
          )}
          Export Report
        </Button>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">CSAT Score</CardTitle>
            <ThumbsUp className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">{csatScore}%</div>
            <p className="text-xs text-muted-foreground">Customer satisfaction</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">NPS Score</CardTitle>
            <TrendingUp className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${npsScore >= 0 ? 'text-success' : 'text-destructive'}`}>
              {npsScore > 0 ? '+' : ''}{npsScore}
            </div>
            <p className="text-xs text-muted-foreground">Net Promoter Score</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Rating</CardTitle>
            <Star className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{avgRating}/5</div>
            <p className="text-xs text-muted-foreground">Average stars</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Calls Analyzed</CardTitle>
            <Brain className="h-4 w-4 text-secondary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analyses.length}</div>
            <p className="text-xs text-muted-foreground">AI analysis complete</p>
          </CardContent>
        </Card>
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Root Causes</CardTitle>
            <AlertTriangle className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{Object.keys(rootCauseData).length}</div>
            <p className="text-xs text-muted-foreground">Categories identified</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="dashboard" className="space-y-4">
        <TabsList>
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="voice-analysis">
            <Volume2 className="h-3.5 w-3.5 mr-1.5" />
            Voice Analysis
          </TabsTrigger>
          <TabsTrigger value="analysis-queue">Analysis Queue</TabsTrigger>
          <TabsTrigger value="reports">AI Reports</TabsTrigger>
          <TabsTrigger value="trends">Trends</TabsTrigger>
        </TabsList>

        <TabsContent value="dashboard">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle>CSAT & NPS Trends</CardTitle>
                <CardDescription>Weekly performance overview</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="date" className="text-xs" />
                      <YAxis className="text-xs" />
                      <Tooltip />
                      <Line type="monotone" dataKey="csat" stroke="hsl(var(--primary))" name="CSAT %" strokeWidth={2} />
                      <Line type="monotone" dataKey="nps" stroke="hsl(var(--success))" name="NPS" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-sm">
              <CardHeader>
                <CardTitle>Root Cause Distribution</CardTitle>
                <CardDescription>AI-detected dissatisfaction reasons</CardDescription>
              </CardHeader>
              <CardContent>
                {pieData.length > 0 ? (
                  <div className="h-[250px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {pieData.map((_, index) => (
                            <Cell key={`cell-${index}`} fill={ROOT_CAUSE_COLORS[index % ROOT_CAUSE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-muted-foreground text-center py-20">No analysis data yet</p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="voice-analysis">
          <VoiceAnalysisTab />
        </TabsContent>

        <TabsContent value="analysis-queue">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Calls Pending Analysis</CardTitle>
              <CardDescription>Select calls to analyze for customer sentiment</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <p className="text-muted-foreground text-center py-8">Loading...</p>
              ) : pendingCalls.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No calls with transcriptions available</p>
              ) : (
                <ScrollArea className="h-[400px]">
                  <div className="space-y-3 pr-4">
                    {pendingCalls.map((call) => {
                      const isAnalyzed = analyses.some(a => a.call_id === call.id);
                      return (
                        <div
                          key={call.id}
                          className="flex items-center justify-between p-4 border rounded-xl shadow-sm"
                        >
                          <div>
                            <p className="font-medium">Call #{call.id.slice(0, 8)}</p>
                            <p className="text-sm text-muted-foreground">
                              {format(new Date(call.started_at), 'MMM d, yyyy h:mm a')}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {isAnalyzed ? (
                              <Badge variant="outline" className="bg-success/10 text-success">Analyzed</Badge>
                            ) : (
                              <Button
                                size="sm"
                                onClick={() => handleAnalyzeCall(call)}
                                disabled={analyzingCallId === call.id}
                              >
                                {analyzingCallId === call.id ? (
                                  <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Analyzing...
                                  </>
                                ) : (
                                  <>
                                    <Brain className="mr-2 h-4 w-4" />
                                    Analyze
                                  </>
                                )}
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reports">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>AI Analysis Reports</CardTitle>
              <CardDescription>Detailed sentiment analysis results</CardDescription>
            </CardHeader>
            <CardContent>
              {analyses.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No analyses completed yet</p>
              ) : (
                <ScrollArea className="h-[400px]">
                  <div className="space-y-4 pr-4">
                    {analyses.map((analysis) => (
                      <Card key={analysis.id} className="shadow-sm">
                        <CardHeader className="pb-2">
                          <div className="flex items-center justify-between">
                            <CardTitle className="text-sm">Analysis #{analysis.id.slice(0, 8)}</CardTitle>
                            <Badge variant="outline" className={getSeverityColor(analysis.severity_level)}>
                              {analysis.severity_level} severity
                            </Badge>
                          </div>
                          <CardDescription>
                            {format(new Date(analysis.analyzed_at), 'MMM d, yyyy h:mm a')}
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          {analysis.frustration_moments && analysis.frustration_moments.length > 0 && (
                            <div className="mb-3">
                              <p className="text-xs font-medium text-muted-foreground mb-1">Frustration Moments</p>
                              <div className="space-y-1">
                                {analysis.frustration_moments.slice(0, 2).map((moment: any, idx: number) => (
                                  <p key={idx} className="text-sm bg-destructive/5 p-2 rounded">
                                    "{moment.customer_words}"
                                  </p>
                                ))}
                              </div>
                            </div>
                          )}
                          {analysis.recommendations && analysis.recommendations.length > 0 && (
                            <div>
                              <p className="text-xs font-medium text-muted-foreground mb-1">Recommendations</p>
                              <ul className="text-sm space-y-1">
                                {analysis.recommendations.slice(0, 2).map((rec: any, idx: number) => (
                                  <li key={idx} className="flex items-start gap-2">
                                    <span className="text-primary">•</span>
                                    {rec.action}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => setViewingAnalysis(analysis)}>
                            View Full Report
                          </Button>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trends">
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Recent Feedback</CardTitle>
              <CardDescription>Latest customer responses</CardDescription>
            </CardHeader>
            <CardContent>
              {feedback.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">No feedback received yet</p>
              ) : (
                <ScrollArea className="h-[300px]">
                  <div className="space-y-3 pr-4">
                    {feedback.slice(0, 10).map((item) => (
                      <div key={item.id} className="p-4 border rounded-xl shadow-sm">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            {item.rating && (
                              <div className="flex items-center gap-1">
                                <Star className={`h-4 w-4 ${getRatingColor(item.rating)} fill-current`} />
                                <span className={`font-medium ${getRatingColor(item.rating)}`}>{item.rating}/5</span>
                              </div>
                            )}
                            {item.nps_score !== null && (
                              <Badge variant="outline" className="text-xs">
                                NPS: {item.nps_score}
                              </Badge>
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(item.created_at), 'MMM d, h:mm a')}
                          </span>
                        </div>
                        {item.feedback_text && (
                          <p className="text-sm text-muted-foreground">{item.feedback_text}</p>
                        )}
                        {item.customer_name && (
                          <p className="text-xs text-muted-foreground mt-2">— {item.customer_name}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Full Analysis Report Dialog */}
      <Dialog open={!!viewingAnalysis} onOpenChange={(open) => !open && setViewingAnalysis(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Sentiment Analysis Report</DialogTitle>
            <DialogDescription>
              {viewingAnalysis && `Analysis #${viewingAnalysis.id.slice(0, 8)} — ${format(new Date(viewingAnalysis.analyzed_at), 'MMM d, yyyy h:mm a')}`}
            </DialogDescription>
          </DialogHeader>
          {viewingAnalysis && (
            <div className="space-y-4 pt-2">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">Severity:</span>
                <Badge variant="outline" className={getSeverityColor(viewingAnalysis.severity_level)}>
                  {viewingAnalysis.severity_level}
                </Badge>
              </div>

              {viewingAnalysis.frustration_moments.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold mb-2">Frustration Moments</h4>
                  <div className="space-y-2">
                    {viewingAnalysis.frustration_moments.map((moment: any, idx: number) => (
                      <div key={idx} className="p-3 bg-destructive/5 rounded-lg">
                        <p className="text-sm font-medium">"{moment.customer_words}"</p>
                        {moment.context && <p className="text-xs text-muted-foreground mt-1">Context: {moment.context}</p>}
                        {moment.timestamp && <p className="text-xs text-muted-foreground">At: {moment.timestamp}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {viewingAnalysis.root_causes.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold mb-2">Root Causes</h4>
                  <div className="space-y-2">
                    {viewingAnalysis.root_causes.map((cause: any, idx: number) => (
                      <div key={idx} className="p-3 bg-warning/5 rounded-lg">
                        <p className="text-sm font-medium">{cause.category || cause.cause}</p>
                        {cause.description && <p className="text-xs text-muted-foreground mt-1">{cause.description}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {viewingAnalysis.recommendations.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold mb-2">Recommendations</h4>
                  <ul className="space-y-2">
                    {viewingAnalysis.recommendations.map((rec: any, idx: number) => (
                      <li key={idx} className="flex items-start gap-2 p-3 bg-primary/5 rounded-lg">
                        <span className="text-primary font-bold">{idx + 1}.</span>
                        <div>
                          <p className="text-sm">{rec.action}</p>
                          {rec.priority && <Badge variant="outline" className="mt-1 text-xs">{rec.priority}</Badge>}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
