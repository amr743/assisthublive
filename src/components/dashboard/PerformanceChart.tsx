import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const mockChartData = [
  { date: 'Jan 9', careScore: 78, referralScore: 65, satisfaction: 4.2 },
  { date: 'Jan 10', careScore: 82, referralScore: 70, satisfaction: 4.4 },
  { date: 'Jan 11', careScore: 80, referralScore: 68, satisfaction: 4.3 },
  { date: 'Jan 12', careScore: 85, referralScore: 75, satisfaction: 4.5 },
  { date: 'Jan 13', careScore: 88, referralScore: 78, satisfaction: 4.6 },
  { date: 'Jan 14', careScore: 86, referralScore: 76, satisfaction: 4.5 },
  { date: 'Jan 15', careScore: 90, referralScore: 82, satisfaction: 4.7 },
];

export function PerformanceChart() {
  return (
    <div className="stat-card">
      <h3 className="font-semibold text-foreground mb-6">Performance Trends</h3>
      <div className="h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={mockChartData}>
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
                boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
              }}
            />
            <Legend />
            <Line 
              type="monotone" 
              dataKey="careScore" 
              name="CARE Score"
              stroke="hsl(var(--chart-1))" 
              strokeWidth={2}
              dot={{ fill: 'hsl(var(--chart-1))' }}
            />
            <Line 
              type="monotone" 
              dataKey="referralScore" 
              name="Referral Score"
              stroke="hsl(var(--chart-2))" 
              strokeWidth={2}
              dot={{ fill: 'hsl(var(--chart-2))' }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
