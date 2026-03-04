import { Phone, FileText, CalendarClock, User, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useCustomerProfile } from '@/contexts/CustomerProfileContext';
import { formatDistanceToNow } from 'date-fns';

interface Interaction {
  id: string;
  customer_id: string;
  customer_name: string;
  student_id: string;
  interaction_type: 'call' | 'remark' | 'follow_up';
  created_at: string;
}

interface RecentInteractionsCardProps {
  interactions: Interaction[];
}

export function RecentInteractionsCard({ interactions }: RecentInteractionsCardProps) {
  const { openCustomerProfile } = useCustomerProfile();

  const interactionConfig: Record<string, { icon: React.ReactNode; label: string; color: string }> = {
    call: {
      icon: <Phone className="h-3 w-3" />,
      label: 'Call',
      color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    },
    remark: {
      icon: <FileText className="h-3 w-3" />,
      label: 'Remark',
      color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
    },
    follow_up: {
      icon: <CalendarClock className="h-3 w-3" />,
      label: 'Follow-up',
      color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
    },
  };

  const handleInteractionClick = (customerId: string) => {
    openCustomerProfile(customerId);
  };

  if (interactions.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="h-5 w-5 text-primary" />
            Recent Customer Interactions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-4">
            No recent interactions found.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <User className="h-5 w-5 text-primary" />
          Recent Customer Interactions
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[200px]">
          <div className="space-y-2 pr-2">
            {interactions.map((interaction) => {
              const config = interactionConfig[interaction.interaction_type];
              return (
                <div
                  key={interaction.id}
                  onClick={() => handleInteractionClick(interaction.customer_id)}
                  className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Badge className={`${config.color} flex items-center gap-1`}>
                      {config.icon}
                      {config.label}
                    </Badge>
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{interaction.customer_name}</p>
                      <p className="text-xs text-muted-foreground">ID: {interaction.student_id}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatDistanceToNow(new Date(interaction.created_at), { addSuffix: true })}
                    </span>
                    <ExternalLink className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
