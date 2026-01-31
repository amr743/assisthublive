import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Play, Download, AlertTriangle, CheckCircle, Clock, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { mockCallTranscripts, mockAgents } from '@/data/mockData';

const sentimentColors = {
  positive: 'bg-success/10 text-success border-success/20',
  neutral: 'bg-muted text-muted-foreground border-muted',
  negative: 'bg-destructive/10 text-destructive border-destructive/20'
};

const statusColors = {
  pending: 'bg-warning/10 text-warning border-warning/20',
  reviewed: 'bg-success/10 text-success border-success/20',
  flagged: 'bg-destructive/10 text-destructive border-destructive/20'
};

export default function CallDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const call = mockCallTranscripts.find(c => c.id === id);
  const agent = mockAgents.find(a => a.id === call?.agentId);

  if (!call) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">Call not found</p>
      </div>
    );
  }

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDate = (timestamp: string) => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const careMetrics = [
    { label: 'Compassion', value: call.careAnalysis.compassion, color: 'bg-chart-5' },
    { label: 'Accountability', value: call.careAnalysis.accountability, color: 'bg-chart-1' },
    { label: 'Resolution', value: call.careAnalysis.resolution, color: 'bg-chart-3' },
    { label: 'Empathy', value: call.careAnalysis.empathy, color: 'bg-chart-2' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/calls')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-foreground">Call with {call.customerName}</h1>
            <Badge variant="outline" className={sentimentColors[call.sentiment]}>
              {call.sentiment}
            </Badge>
            <Badge variant="outline" className={statusColors[call.status]}>
              {call.status === 'flagged' && <AlertTriangle className="h-3 w-3 mr-1" />}
              {call.status === 'reviewed' && <CheckCircle className="h-3 w-3 mr-1" />}
              {call.status}
            </Badge>
          </div>
          <p className="text-muted-foreground mt-1">{formatDate(call.timestamp)}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2">
            <Play className="h-4 w-4" />
            Play Audio
          </Button>
          <Button variant="outline" className="gap-2">
            <Download className="h-4 w-4" />
            Export
          </Button>
        </div>
      </div>

      {/* Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <User className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Agent</p>
                <p className="font-semibold text-foreground">{agent?.name}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-accent/10">
                <Clock className="h-5 w-5 text-accent" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Duration</p>
                <p className="font-semibold text-foreground">{formatDuration(call.duration)}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">CARE Score</p>
              <p className="text-3xl font-bold text-primary">{call.careAnalysis.overallScore}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">Referral Score</p>
              <p className="text-3xl font-bold text-accent">{call.referralScore}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Transcript */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Transcript</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="bg-muted/50 rounded-lg p-4 max-h-[500px] overflow-y-auto">
              <pre className="whitespace-pre-wrap text-sm text-foreground font-sans leading-relaxed">
                {call.transcript}
              </pre>
            </div>
          </CardContent>
        </Card>

        {/* CARE Analysis */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>CARE Analysis</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {careMetrics.map((metric) => (
                <div key={metric.label} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-foreground">{metric.label}</span>
                    <span className="text-sm font-bold text-foreground">{metric.value}%</span>
                  </div>
                  <Progress value={metric.value} className="h-2" />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>AI Recommendations</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {call.careAnalysis.recommendations.map((rec, index) => (
                  <li key={index} className="flex items-start gap-2">
                    <div className="h-2 w-2 rounded-full bg-primary mt-2 flex-shrink-0" />
                    <span className="text-sm text-muted-foreground">{rec}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
