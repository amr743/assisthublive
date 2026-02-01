import { useState, useEffect } from 'react';
import { Heart, Users, Calendar, TrendingUp, Clock, CheckCircle, AlertCircle, ChevronDown, ChevronRight } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';

interface CoachingTicket {
  id: string;
  coaching_points: any;
  action_items: any;
  coaching_minutes: number | null;
  status: string;
  scheduled_date: string | null;
  created_at: string;
  created_by: string;
}

export default function CoachingHub() {
  const [tickets, setTickets] = useState<CoachingTicket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedTicket, setExpandedTicket] = useState<string | null>(null);

  useEffect(() => {
    const fetchTickets = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data, error } = await supabase
          .from('coaching_tickets')
          .select('*')
          .eq('agent_id', user.id)
          .order('created_at', { ascending: false });

        if (error) throw error;
        setTickets(data || []);
      } catch (error) {
        console.error('Error fetching tickets:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchTickets();
  }, []);

  const pendingCount = tickets.filter((t) => t.status === 'pending').length;
  const completedCount = tickets.filter((t) => t.status === 'completed').length;

  const statusColors: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
    scheduled: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    completed: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  };

  const priorityColors: Record<string, string> = {
    high: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
    medium: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
    low: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Coaching Hub</h1>
        <p className="text-muted-foreground">Your coaching sessions and performance feedback</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Sessions</CardTitle>
            <AlertCircle className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{pendingCount}</div>
            <p className="text-xs text-muted-foreground">Awaiting your review</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completedCount}</div>
            <p className="text-xs text-muted-foreground">Sessions completed</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Tickets</CardTitle>
            <Heart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{tickets.length}</div>
            <p className="text-xs text-muted-foreground">All time</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Est. Coaching Time</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {tickets.filter((t) => t.status !== 'completed').reduce((sum, t) => sum + (t.coaching_minutes || 0), 0)} min
            </div>
            <p className="text-xs text-muted-foreground">Remaining</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Your Coaching Tickets</CardTitle>
          <CardDescription>Feedback and action items from quality audits</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground text-center py-8">Loading tickets...</p>
          ) : tickets.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              No coaching tickets yet. Great job maintaining quality!
            </p>
          ) : (
            <ScrollArea className="h-[500px]">
              <div className="space-y-3 pr-4">
                {tickets.map((ticket) => (
                  <Collapsible
                    key={ticket.id}
                    open={expandedTicket === ticket.id}
                    onOpenChange={(open) => setExpandedTicket(open ? ticket.id : null)}
                  >
                    <Card>
                      <CollapsibleTrigger className="w-full">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              {expandedTicket === ticket.id ? (
                                <ChevronDown className="h-4 w-4" />
                              ) : (
                                <ChevronRight className="h-4 w-4" />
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
                            <Badge className={statusColors[ticket.status]}>
                              {ticket.status}
                            </Badge>
                          </div>
                        </CardContent>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <CardContent className="pt-0 pb-4 px-4">
                          <div className="border-t pt-4 space-y-4">
                            {/* Coaching Points */}
                            {Array.isArray(ticket.coaching_points) && ticket.coaching_points.length > 0 && (
                              <div>
                                <p className="text-sm font-medium mb-2">Coaching Points</p>
                                <div className="space-y-2">
                                  {ticket.coaching_points.map((point: any, idx: number) => (
                                    <div key={idx} className="bg-muted/50 rounded-lg p-3">
                                      <div className="flex items-center gap-2 mb-1">
                                        <p className="font-medium text-sm">{point.title}</p>
                                        <Badge className={priorityColors[point.priority]} variant="outline">
                                          {point.priority}
                                        </Badge>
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

                            <Button variant="outline" size="sm" className="w-full">
                              Mark as Reviewed
                            </Button>
                          </div>
                        </CardContent>
                      </CollapsibleContent>
                    </Card>
                  </Collapsible>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
