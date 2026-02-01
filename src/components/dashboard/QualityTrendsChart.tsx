import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ReferenceLine } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface TrendDataPoint {
  date: string;
  weighted_total: number;
  soft_skills: number;
  process_compliance: number;
  forms_audit: number;
  customer_engagement: number;
  call_count: number;
}

interface QualityTrendsChartProps {
  data: TrendDataPoint[];
  title?: string;
  targetScore?: number;
}

export function QualityTrendsChart({ 
  data, 
  title = "Quality Score Trends",
  targetScore = 80 
}: QualityTrendsChartProps) {
  // Calculate trend direction
  const getTrend = (current: number, previous: number) => {
    const diff = current - previous;
    if (diff > 2) return { icon: TrendingUp, color: 'text-green-500', label: 'Improving' };
    if (diff < -2) return { icon: TrendingDown, color: 'text-red-500', label: 'Declining' };
    return { icon: Minus, color: 'text-yellow-500', label: 'Stable' };
  };

  const latestScore = data[data.length - 1]?.weighted_total || 0;
  const previousScore = data[data.length - 2]?.weighted_total || latestScore;
  const trend = getTrend(latestScore, previousScore);
  const TrendIcon = trend.icon;

  // Calculate averages
  const avgScore = data.length > 0 
    ? Math.round(data.reduce((sum, d) => sum + d.weighted_total, 0) / data.length) 
    : 0;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              {title}
              <Badge variant={latestScore >= targetScore ? "default" : "destructive"}>
                {latestScore >= targetScore ? "On Target" : "Below Target"}
              </Badge>
            </CardTitle>
            <CardDescription>Weighted scorecard performance over time</CardDescription>
          </div>
          <div className="text-right">
            <div className="flex items-center gap-1">
              <TrendIcon className={`h-5 w-5 ${trend.color}`} />
              <span className={`text-2xl font-bold ${trend.color}`}>{latestScore}%</span>
            </div>
            <p className="text-xs text-muted-foreground">{trend.label}</p>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="overall" className="space-y-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overall">Overall Score</TabsTrigger>
            <TabsTrigger value="categories">By Category</TabsTrigger>
            <TabsTrigger value="breakdown">Score Breakdown</TabsTrigger>
          </TabsList>
          
          <TabsContent value="overall">
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="date" 
                    stroke="hsl(var(--muted-foreground))" 
                    fontSize={12}
                    tickLine={false}
                  />
                  <YAxis 
                    stroke="hsl(var(--muted-foreground))" 
                    fontSize={12}
                    tickLine={false}
                    domain={[0, 100]}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                    formatter={(value: number) => [`${value}%`, 'Weighted Score']}
                  />
                  <ReferenceLine 
                    y={targetScore} 
                    stroke="hsl(var(--destructive))" 
                    strokeDasharray="5 5" 
                    label={{ value: `Target: ${targetScore}%`, fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="weighted_total" 
                    name="Weighted Total"
                    stroke="hsl(var(--primary))" 
                    strokeWidth={3}
                    dot={{ fill: 'hsl(var(--primary))', strokeWidth: 2, r: 4 }}
                    activeDot={{ r: 6, strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-4 text-center">
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-2xl font-bold text-primary">{avgScore}%</p>
                <p className="text-xs text-muted-foreground">Period Average</p>
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-2xl font-bold">{Math.max(...data.map(d => d.weighted_total))}%</p>
                <p className="text-xs text-muted-foreground">Highest Score</p>
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <p className="text-2xl font-bold">{Math.min(...data.map(d => d.weighted_total))}%</p>
                <p className="text-xs text-muted-foreground">Lowest Score</p>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="categories">
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis 
                    dataKey="date" 
                    stroke="hsl(var(--muted-foreground))" 
                    fontSize={12}
                    tickLine={false}
                  />
                  <YAxis 
                    stroke="hsl(var(--muted-foreground))" 
                    fontSize={12}
                    tickLine={false}
                    domain={[0, 100]}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                    formatter={(value: number, name: string) => [`${value}%`, name]}
                  />
                  <Legend />
                  <Line 
                    type="monotone" 
                    dataKey="soft_skills" 
                    name="Soft Skills (50%)"
                    stroke="hsl(var(--chart-1))" 
                    strokeWidth={2}
                    dot={{ fill: 'hsl(var(--chart-1))', r: 3 }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="process_compliance" 
                    name="Process (30%)"
                    stroke="hsl(var(--chart-2))" 
                    strokeWidth={2}
                    dot={{ fill: 'hsl(var(--chart-2))', r: 3 }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="forms_audit" 
                    name="Forms Audit (10%)"
                    stroke="hsl(var(--chart-3))" 
                    strokeWidth={2}
                    dot={{ fill: 'hsl(var(--chart-3))', r: 3 }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="customer_engagement" 
                    name="Engagement (10%)"
                    stroke="hsl(var(--chart-4))" 
                    strokeWidth={2}
                    dot={{ fill: 'hsl(var(--chart-4))', r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </TabsContent>

          <TabsContent value="breakdown">
            <div className="space-y-4">
              {data.length > 0 && (
                <>
                  <CategoryBreakdownBar 
                    label="Soft Skills" 
                    weight={50} 
                    score={data[data.length - 1].soft_skills} 
                    color="hsl(var(--chart-1))"
                  />
                  <CategoryBreakdownBar 
                    label="Process Compliance" 
                    weight={30} 
                    score={data[data.length - 1].process_compliance} 
                    color="hsl(var(--chart-2))"
                  />
                  <CategoryBreakdownBar 
                    label="Forms Audit" 
                    weight={10} 
                    score={data[data.length - 1].forms_audit} 
                    color="hsl(var(--chart-3))"
                  />
                  <CategoryBreakdownBar 
                    label="Customer Engagement" 
                    weight={10} 
                    score={data[data.length - 1].customer_engagement} 
                    color="hsl(var(--chart-4))"
                  />
                </>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

interface CategoryBreakdownBarProps {
  label: string;
  weight: number;
  score: number;
  color: string;
}

function CategoryBreakdownBar({ label, weight, score, color }: CategoryBreakdownBarProps) {
  const contribution = Math.round((score * weight) / 100);
  
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">
          {score}% × {weight}% = <span className="font-bold text-foreground">{contribution} pts</span>
        </span>
      </div>
      <div className="h-3 bg-muted rounded-full overflow-hidden">
        <div 
          className="h-full rounded-full transition-all duration-500"
          style={{ 
            width: `${score}%`, 
            backgroundColor: color 
          }}
        />
      </div>
    </div>
  );
}
