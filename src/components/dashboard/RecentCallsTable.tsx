import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Eye } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface CallWithAgent {
  id: string;
  agent_id: string;
  agent_name: string;
  customer_name: string;
  duration: number;
  sentiment: 'positive' | 'neutral' | 'negative';
  status: 'pending' | 'reviewed' | 'flagged';
  overall_score: number;
  timestamp: string;
}

interface RecentCallsTableProps {
  calls: CallWithAgent[];
  limit?: number;
}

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

export function RecentCallsTable({ calls, limit = 5 }: RecentCallsTableProps) {
  const navigate = useNavigate();
  const displayCalls = calls.slice(0, limit);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDate = (timestamp: string) => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (displayCalls.length === 0) {
    return (
      <div className="stat-card overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-foreground">Recent Calls</h3>
        </div>
        <p className="text-muted-foreground text-sm text-center py-8">
          No recent calls to display
        </p>
      </div>
    );
  }

  return (
    <div className="stat-card overflow-hidden">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-foreground">Recent Calls</h3>
        <Button variant="ghost" size="sm" onClick={() => navigate('/calls')}>
          View All
        </Button>
      </div>
      <div className="overflow-x-auto -mx-6 px-6">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left text-xs font-medium text-muted-foreground pb-3">Agent</th>
              <th className="text-left text-xs font-medium text-muted-foreground pb-3">Customer</th>
              <th className="text-left text-xs font-medium text-muted-foreground pb-3">Duration</th>
              <th className="text-left text-xs font-medium text-muted-foreground pb-3">Sentiment</th>
              <th className="text-left text-xs font-medium text-muted-foreground pb-3">Status</th>
              <th className="text-left text-xs font-medium text-muted-foreground pb-3">Score</th>
              <th className="text-right text-xs font-medium text-muted-foreground pb-3"></th>
            </tr>
          </thead>
          <tbody>
            {displayCalls.map((call) => (
              <tr key={call.id} className="border-b border-border/50 last:border-0">
                <td className="py-3 text-sm font-medium text-foreground">{call.agent_name}</td>
                <td className="py-3 text-sm text-muted-foreground">{call.customer_name}</td>
                <td className="py-3 text-sm text-muted-foreground">{formatDuration(call.duration)}</td>
                <td className="py-3">
                  <Badge variant="outline" className={sentimentColors[call.sentiment]}>
                    {call.sentiment}
                  </Badge>
                </td>
                <td className="py-3">
                  <Badge variant="outline" className={statusColors[call.status]}>
                    {call.status}
                  </Badge>
                </td>
                <td className="py-3 text-sm font-semibold text-foreground">{call.overall_score}</td>
                <td className="py-3 text-right">
                  <Button variant="ghost" size="icon" onClick={() => navigate(`/calls/${call.id}`)}>
                    <Eye className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
