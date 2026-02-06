import { useState, useEffect } from 'react';
import { Loader2, TrendingUp, Search, AlertCircle, BarChart3 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export function KBAnalyticsDashboard() {
  const [loading, setLoading] = useState(true);
  const [topSearches, setTopSearches] = useState<any[]>([]);
  const [noResultQueries, setNoResultQueries] = useState<any[]>([]);
  const [usageStats, setUsageStats] = useState<any[]>([]);
  const [topArticles, setTopArticles] = useState<any[]>([]);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const [searchesRes, usageRes, articlesRes] = await Promise.all([
        supabase
          .from('kb_search_queries')
          .select('query_text, results_count, created_at')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('kb_usage_events')
          .select('event_type, created_at')
          .order('created_at', { ascending: false })
          .limit(200),
        supabase
          .from('knowledge_articles')
          .select('id, title, article_number, view_count')
          .eq('is_published', true)
          .order('view_count', { ascending: false })
          .limit(10),
      ]);

      // Process search queries
      const searches = searchesRes.data || [];
      const queryMap = new Map<string, { count: number; noResults: number }>();
      searches.forEach(s => {
        const q = s.query_text.toLowerCase().trim();
        const existing = queryMap.get(q) || { count: 0, noResults: 0 };
        existing.count++;
        if (s.results_count === 0) existing.noResults++;
        queryMap.set(q, existing);
      });

      const sortedQueries = Array.from(queryMap.entries())
        .map(([query, stats]) => ({ query, ...stats }))
        .sort((a, b) => b.count - a.count);

      setTopSearches(sortedQueries.slice(0, 10));
      setNoResultQueries(sortedQueries.filter(q => q.noResults > 0).slice(0, 10));

      // Process usage events
      const usage = usageRes.data || [];
      const eventMap = new Map<string, number>();
      usage.forEach(e => {
        eventMap.set(e.event_type, (eventMap.get(e.event_type) || 0) + 1);
      });
      setUsageStats(Array.from(eventMap.entries()).map(([type, count]) => ({
        type: type.replace(/_/g, ' '),
        count,
      })));

      setTopArticles(articlesRes.data || []);
    } catch (err) {
      console.error('Analytics error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <ScrollArea className="h-[calc(100vh-18rem)]">
      <div className="space-y-4 pr-4">
        {/* Stats Row */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium">Total Searches</span>
              </div>
              <p className="text-2xl font-bold mt-2">
                {topSearches.reduce((sum, q) => sum + q.count, 0)}
              </p>
            </CardContent>
          </Card>
          <Card className="shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-warning" />
                <span className="text-sm font-medium">No-Result Queries</span>
              </div>
              <p className="text-2xl font-bold mt-2">
                {noResultQueries.reduce((sum, q) => sum + q.noResults, 0)}
              </p>
            </CardContent>
          </Card>
          <Card className="shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-success" />
                <span className="text-sm font-medium">Usage Events</span>
              </div>
              <p className="text-2xl font-bold mt-2">
                {usageStats.reduce((sum, s) => sum + s.count, 0)}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Usage chart */}
        {usageStats.length > 0 && (
          <Card className="shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Usage by Event Type</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={usageStats}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="type" tick={{ fontSize: 10 }} className="fill-muted-foreground" />
                    <YAxis tick={{ fontSize: 10 }} className="fill-muted-foreground" />
                    <Tooltip />
                    <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {/* Top Searches */}
          <Card className="shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Top Searches</CardTitle>
              <CardDescription className="text-xs">Most frequent search queries</CardDescription>
            </CardHeader>
            <CardContent>
              {topSearches.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">No search data yet</p>
              ) : (
                <div className="space-y-2">
                  {topSearches.map((q, i) => (
                    <div key={i} className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground truncate flex-1">{q.query}</span>
                      <Badge variant="secondary" className="text-[10px] font-mono ml-2">{q.count}×</Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Top Articles */}
          <Card className="shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Most Viewed Articles</CardTitle>
              <CardDescription className="text-xs">Articles by view count</CardDescription>
            </CardHeader>
            <CardContent>
              {topArticles.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">No view data yet</p>
              ) : (
                <div className="space-y-2">
                  {topArticles.map(a => (
                    <div key={a.id} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-1 truncate flex-1">
                        {a.article_number && (
                          <Badge variant="outline" className="font-mono text-[10px] px-1 flex-shrink-0">
                            {a.article_number}
                          </Badge>
                        )}
                        <span className="truncate text-muted-foreground">{a.title}</span>
                      </div>
                      <Badge variant="secondary" className="text-[10px] font-mono ml-2">
                        {a.view_count || 0} views
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Search Gaps */}
        {noResultQueries.length > 0 && (
          <Card className="shadow-sm border-warning/30">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-warning" />
                Search Gaps
              </CardTitle>
              <CardDescription className="text-xs">Queries that returned no results — consider adding content</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {noResultQueries.map((q, i) => (
                  <Badge key={i} variant="outline" className="text-xs border-warning/30 text-warning">
                    {q.query} ({q.noResults}×)
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </ScrollArea>
  );
}
