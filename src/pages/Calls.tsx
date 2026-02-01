import { useState, useMemo } from 'react';
import { Search, Upload, Eye, AlertTriangle, CheckCircle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { mockCallTranscripts, mockAgents } from '@/data/mockData';
import { useNavigate } from 'react-router-dom';
import { searchQuerySchema } from '@/lib/validations';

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

export default function Calls() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sentimentFilter, setSentimentFilter] = useState('all');

  const getAgentName = (agentId: string) => {
    return mockAgents.find(a => a.id === agentId)?.name || 'Unknown';
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDate = (timestamp: string) => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Sanitize and validate search query
  const sanitizedQuery = useMemo(() => {
    const result = searchQuerySchema.safeParse(searchQuery);
    return result.success ? result.data : '';
  }, [searchQuery]);

  const filteredCalls = mockCallTranscripts.filter(call => {
    const matchesSearch = call.customerName.toLowerCase().includes(sanitizedQuery.toLowerCase()) ||
      getAgentName(call.agentId).toLowerCase().includes(sanitizedQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || call.status === statusFilter;
    const matchesSentiment = sentimentFilter === 'all' || call.sentiment === sentimentFilter;
    return matchesSearch && matchesStatus && matchesSentiment;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Call Transcripts</h1>
          <p className="text-muted-foreground mt-1">Review and analyze call recordings with AI transcription</p>
        </div>
        <Button className="gap-2">
          <Upload className="h-4 w-4" />
          Upload Recording
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by customer or agent name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                maxLength={200}
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full md:w-40">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="reviewed">Reviewed</SelectItem>
                <SelectItem value="flagged">Flagged</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sentimentFilter} onValueChange={setSentimentFilter}>
              <SelectTrigger className="w-full md:w-40">
                <SelectValue placeholder="Sentiment" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sentiment</SelectItem>
                <SelectItem value="positive">Positive</SelectItem>
                <SelectItem value="neutral">Neutral</SelectItem>
                <SelectItem value="negative">Negative</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Calls Grid */}
      <div className="grid gap-4">
        {filteredCalls.map((call) => (
          <Card key={call.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => navigate(`/calls/${call.id}`)}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="font-semibold text-foreground">{call.customerName}</h3>
                    <Badge variant="outline" className={sentimentColors[call.sentiment]}>
                      {call.sentiment}
                    </Badge>
                    <Badge variant="outline" className={statusColors[call.status]}>
                      {call.status === 'flagged' && <AlertTriangle className="h-3 w-3 mr-1" />}
                      {call.status === 'reviewed' && <CheckCircle className="h-3 w-3 mr-1" />}
                      {call.status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-6 text-sm text-muted-foreground">
                    <span>Agent: <span className="text-foreground font-medium">{getAgentName(call.agentId)}</span></span>
                    <span>Duration: <span className="text-foreground font-medium">{formatDuration(call.duration)}</span></span>
                    <span>{formatDate(call.timestamp)}</span>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground line-clamp-2">
                    {call.transcript.substring(0, 150)}...
                  </p>
                </div>
                <div className="flex items-center gap-4 ml-4">
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">CARE Score</p>
                    <p className="text-2xl font-bold text-primary">{call.careAnalysis.overallScore}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Referral</p>
                    <p className="text-2xl font-bold text-accent">{call.referralScore}</p>
                  </div>
                  <Button variant="ghost" size="icon">
                    <Eye className="h-5 w-5" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredCalls.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">No calls found matching your filters.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
