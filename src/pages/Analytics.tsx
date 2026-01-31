import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useState } from 'react';
import { mockAgents, mockCallTranscripts, mockPerformanceMetrics } from '@/data/mockData';

const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

export default function Analytics() {
  const [timeRange, setTimeRange] = useState('7d');

  // Agent performance data for bar chart
  const agentPerformance = mockAgents.map(agent => ({
    name: agent.name.split(' ')[0],
    performance: agent.performanceScore,
    satisfaction: agent.customerSatisfaction * 20,
    referral: agent.referralScore
  }));

  // Sentiment distribution
  const sentimentData = [
    { name: 'Positive', value: mockCallTranscripts.filter(c => c.sentiment === 'positive').length },
    { name: 'Neutral', value: mockCallTranscripts.filter(c => c.sentiment === 'neutral').length },
    { name: 'Negative', value: mockCallTranscripts.filter(c => c.sentiment === 'negative').length },
  ];

  // CARE score trends
  const careTrends = [
    { date: 'Week 1', compassion: 75, accountability: 80, resolution: 82, empathy: 78 },
    { date: 'Week 2', compassion: 78, accountability: 82, resolution: 85, empathy: 80 },
    { date: 'Week 3', compassion: 80, accountability: 85, resolution: 87, empathy: 83 },
    { date: 'Week 4', compassion: 82, accountability: 88, resolution: 90, empathy: 85 },
  ];

  // Call volume by hour
  const callVolume = [
    { hour: '9AM', calls: 45 },
    { hour: '10AM', calls: 62 },
    { hour: '11AM', calls: 78 },
    { hour: '12PM', calls: 55 },
    { hour: '1PM', calls: 48 },
    { hour: '2PM', calls: 72 },
    { hour: '3PM', calls: 85 },
    { hour: '4PM', calls: 68 },
    { hour: '5PM', calls: 42 },
  ];

  // Key metrics
  const metrics = {
    totalCalls: mockAgents.reduce((sum, a) => sum + a.callsHandled, 0),
    avgHandleTime: (mockAgents.reduce((sum, a) => sum + a.avgHandleTime, 0) / mockAgents.length).toFixed(1),
    firstCallResolution: 84,
    avgCareScore: Math.round(mockCallTranscripts.reduce((sum, c) => sum + c.careAnalysis.overallScore, 0) / mockCallTranscripts.length),
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Analytics</h1>
          <p className="text-muted-foreground mt-1">Comprehensive performance insights and trends</p>
        </div>
        <Select value={timeRange} onValueChange={setTimeRange}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Total Calls</p>
            <p className="text-3xl font-bold text-foreground">{metrics.totalCalls}</p>
            <p className="text-xs text-success mt-1">+12% vs last period</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Avg Handle Time</p>
            <p className="text-3xl font-bold text-foreground">{metrics.avgHandleTime}m</p>
            <p className="text-xs text-success mt-1">-8% vs last period</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">First Call Resolution</p>
            <p className="text-3xl font-bold text-foreground">{metrics.firstCallResolution}%</p>
            <p className="text-xs text-success mt-1">+5% vs last period</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Avg CARE Score</p>
            <p className="text-3xl font-bold text-primary">{metrics.avgCareScore}</p>
            <p className="text-xs text-success mt-1">+3% vs last period</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Agent Performance</CardTitle>
            <CardDescription>Performance scores by agent</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={agentPerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }}
                  />
                  <Legend />
                  <Bar dataKey="performance" name="Performance" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="referral" name="Referral" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Call Sentiment Distribution</CardTitle>
            <CardDescription>Breakdown of call sentiments</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={sentimentData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {sentimentData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>CARE Score Trends</CardTitle>
            <CardDescription>Weekly CARE framework performance</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={careTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} domain={[70, 100]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="compassion" name="Compassion" stroke="hsl(var(--chart-5))" strokeWidth={2} />
                  <Line type="monotone" dataKey="accountability" name="Accountability" stroke="hsl(var(--chart-1))" strokeWidth={2} />
                  <Line type="monotone" dataKey="resolution" name="Resolution" stroke="hsl(var(--chart-3))" strokeWidth={2} />
                  <Line type="monotone" dataKey="empathy" name="Empathy" stroke="hsl(var(--chart-2))" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Call Volume by Hour</CardTitle>
            <CardDescription>Peak call times throughout the day</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={callVolume}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="hour" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }}
                  />
                  <Bar dataKey="calls" name="Calls" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
