import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { AlertTriangle } from 'lucide-react';

interface RuleViolation {
  rule_code: string;
  rule_name: string;
  violation_count: number;
  rule_type: 'soft_skill' | 'common_concern' | 'sla';
}

interface RuleViolationsChartProps {
  violations: RuleViolation[];
}

export function RuleViolationsChart({ violations }: RuleViolationsChartProps) {
  const sortedViolations = [...violations].sort((a, b) => b.violation_count - a.violation_count).slice(0, 10);

  const getBarColor = (type: string) => {
    switch (type) {
      case 'soft_skill': return 'hsl(var(--chart-1))';
      case 'sla': return 'hsl(var(--destructive))';
      case 'common_concern': return 'hsl(var(--chart-3))';
      default: return 'hsl(var(--muted))';
    }
  };

  const totalViolations = violations.reduce((sum, v) => sum + v.violation_count, 0);
  const mostCommon = sortedViolations[0];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-destructive" />
          Top Rule Violations
        </CardTitle>
        <CardDescription>
          Most frequently violated rules across all audits
        </CardDescription>
      </CardHeader>
      <CardContent>
        {violations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <AlertTriangle className="h-12 w-12 mb-2 opacity-20" />
            <p>No violation data available</p>
          </div>
        ) : (
          <>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sortedViolations} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                  <XAxis 
                    type="number" 
                    stroke="hsl(var(--muted-foreground))" 
                    fontSize={12}
                    tickLine={false}
                  />
                  <YAxis 
                    type="category"
                    dataKey="rule_name" 
                    stroke="hsl(var(--muted-foreground))" 
                    fontSize={11}
                    tickLine={false}
                    width={120}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                    formatter={(value: number, name: string, props: any) => [
                      `${value} violations`,
                      props.payload.rule_code
                    ]}
                  />
                  <Bar dataKey="violation_count" radius={[0, 4, 4, 0]}>
                    {sortedViolations.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={getBarColor(entry.rule_type)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            
            <div className="mt-4 grid grid-cols-3 gap-4 text-center text-sm">
              <div className="p-2 rounded-lg bg-muted/50">
                <p className="text-xl font-bold text-destructive">{totalViolations}</p>
                <p className="text-xs text-muted-foreground">Total Violations</p>
              </div>
              <div className="p-2 rounded-lg bg-muted/50">
                <p className="text-xl font-bold">{violations.length}</p>
                <p className="text-xs text-muted-foreground">Unique Rules</p>
              </div>
              <div className="p-2 rounded-lg bg-muted/50">
                <p className="text-lg font-bold truncate">{mostCommon?.rule_code || '-'}</p>
                <p className="text-xs text-muted-foreground">Most Common</p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-center gap-6 text-xs">
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded" style={{ backgroundColor: 'hsl(var(--chart-1))' }} />
                <span>Soft Skills</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded" style={{ backgroundColor: 'hsl(var(--destructive))' }} />
                <span>SLA</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded" style={{ backgroundColor: 'hsl(var(--chart-3))' }} />
                <span>Common Concern</span>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
