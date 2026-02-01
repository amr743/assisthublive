import { Phone, User, Calendar, CheckCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';

interface LastCall {
  id: string;
  customer_name: string | null;
  call_type: string;
  status: string;
  started_at: string;
  duration_seconds: number | null;
}

interface LastInteractionCardProps {
  lastCall: LastCall | null;
}

export function LastInteractionCard({ lastCall }: LastInteractionCardProps) {
  const formatCallType = (type: string) => {
    return type
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return '--';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const statusColors: Record<string, string> = {
    in_progress: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    completed: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
    cancelled: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  };

  if (!lastCall) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Phone className="h-5 w-5 text-primary" />
            Last Customer Interaction
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            No recent calls found.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Phone className="h-5 w-5 text-primary" />
          Last Customer Interaction
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium text-sm">{lastCall.customer_name || 'Unknown Customer'}</span>
          </div>
          <Badge className={statusColors[lastCall.status] || statusColors.completed}>
            {lastCall.status.replace('_', ' ')}
          </Badge>
        </div>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Calendar className="h-3 w-3" />
            <span>{format(new Date(lastCall.started_at), 'MMM d, h:mm a')}</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <CheckCircle className="h-3 w-3" />
            <span>{formatDuration(lastCall.duration_seconds)}</span>
          </div>
        </div>
        <div className="pt-1">
          <Badge variant="outline" className="text-xs">
            {formatCallType(lastCall.call_type)}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
