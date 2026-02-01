import { useState, useEffect } from 'react';
import { MessageSquare, Star, TrendingUp, Users, ThumbsUp, ThumbsDown } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

interface FeedbackRecord {
  id: string;
  rating: number | null;
  nps_score: number | null;
  feedback_text: string | null;
  created_at: string;
  customer_name?: string;
  agent_name?: string;
}

export default function CustomerFeedback() {
  const [feedback, setFeedback] = useState<FeedbackRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchFeedback();
  }, []);

  const fetchFeedback = async () => {
    try {
      const { data, error } = await supabase
        .from('customer_feedback')
        .select(`
          *,
          customers(name),
          calls(agent_id)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setFeedback(data?.map((f) => ({
        ...f,
        customer_name: (f.customers as any)?.name,
      })) || []);
    } catch (error) {
      console.error('Error fetching feedback:', error);
    } finally {
      setIsLoading(false);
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

  // Rating distribution
  const ratingDistribution = [5, 4, 3, 2, 1].map((rating) => ({
    rating: `${rating} Stars`,
    count: ratingsWithValues.filter((f) => f.rating === rating).length,
    percentage: ratingsWithValues.length > 0
      ? Math.round((ratingsWithValues.filter((f) => f.rating === rating).length / ratingsWithValues.length) * 100)
      : 0,
  }));

  // Trend data (mock for now, would aggregate by date)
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
    if (rating >= 4) return 'text-green-600 dark:text-green-400';
    if (rating >= 3) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-red-600 dark:text-red-400';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Customer Feedback</h1>
        <p className="text-muted-foreground">CSAT and NPS tracking dashboard</p>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">CSAT Score</CardTitle>
            <ThumbsUp className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">{csatScore}%</div>
            <p className="text-xs text-muted-foreground">Customer satisfaction</p>
          </CardContent>
        </Card>
        <Card>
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
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Rating</CardTitle>
            <Star className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{avgRating}/5</div>
            <p className="text-xs text-muted-foreground">Average stars</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Responses</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{feedback.length}</div>
            <p className="text-xs text-muted-foreground">Feedback received</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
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

        <Card>
          <CardHeader>
            <CardTitle>Rating Distribution</CardTitle>
            <CardDescription>Breakdown by star rating</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {ratingDistribution.map((item) => (
                <div key={item.rating} className="flex items-center gap-3">
                  <span className="text-sm w-16">{item.rating}</span>
                  <Progress value={item.percentage} className="flex-1" />
                  <span className="text-sm text-muted-foreground w-12">{item.count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Feedback */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Feedback</CardTitle>
          <CardDescription>Latest customer responses</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground text-center py-8">Loading feedback...</p>
          ) : feedback.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">No feedback received yet</p>
          ) : (
            <ScrollArea className="h-[300px]">
              <div className="space-y-3 pr-4">
                {feedback.slice(0, 10).map((item) => (
                  <div key={item.id} className="p-4 border rounded-lg">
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
    </div>
  );
}
