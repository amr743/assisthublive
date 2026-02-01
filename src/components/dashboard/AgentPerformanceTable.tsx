import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { TrendingUp, TrendingDown, Minus, Award, AlertTriangle } from 'lucide-react';

interface AgentPerformance {
  agent_id: string;
  agent_name: string;
  total_audits: number;
  avg_score: number;
  score_trend: 'up' | 'down' | 'stable';
  soft_skills_avg: number;
  process_avg: number;
  coaching_tickets: number;
  last_audit_date: string;
}

interface AgentPerformanceTableProps {
  agents: AgentPerformance[];
  targetScore?: number;
}

export function AgentPerformanceTable({ agents, targetScore = 80 }: AgentPerformanceTableProps) {
  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up': return <TrendingUp className="h-4 w-4 text-green-500" />;
      case 'down': return <TrendingDown className="h-4 w-4 text-red-500" />;
      default: return <Minus className="h-4 w-4 text-yellow-500" />;
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-emerald-600 dark:text-emerald-400';
    if (score >= 60) return 'text-amber-600 dark:text-amber-400';
    return 'text-destructive';
  };

  const getProgressColor = (score: number) => {
    if (score >= 80) return 'bg-emerald-500';
    if (score >= 60) return 'bg-amber-500';
    return 'bg-destructive';
  };

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Agent</TableHead>
            <TableHead className="text-center">Audits</TableHead>
            <TableHead className="text-center">Avg Score</TableHead>
            <TableHead className="text-center">Trend</TableHead>
            <TableHead>Soft Skills</TableHead>
            <TableHead>Process</TableHead>
            <TableHead className="text-center">Coaching</TableHead>
            <TableHead className="text-right">Last Audit</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {agents.length === 0 ? (
            <TableRow>
              <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                No agent performance data available
              </TableCell>
            </TableRow>
          ) : (
            agents.map((agent) => (
              <TableRow key={agent.agent_id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="text-xs">
                        {agent.agent_name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium">{agent.agent_name}</p>
                      {agent.avg_score >= 90 && (
                        <Badge variant="outline" className="text-xs mt-1">
                          <Award className="h-3 w-3 mr-1" />
                          Top Performer
                        </Badge>
                      )}
                      {agent.avg_score < 60 && (
                        <Badge variant="destructive" className="text-xs mt-1">
                          <AlertTriangle className="h-3 w-3 mr-1" />
                          Needs Attention
                        </Badge>
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-center">
                  <span className="font-medium">{agent.total_audits}</span>
                </TableCell>
                <TableCell className="text-center">
                  <span className={`text-lg font-bold ${getScoreColor(agent.avg_score)}`}>
                    {agent.avg_score}%
                  </span>
                </TableCell>
                <TableCell className="text-center">
                  <div className="flex items-center justify-center">
                    {getTrendIcon(agent.score_trend)}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="space-y-1 w-24">
                    <div className="flex justify-between text-xs">
                      <span>{agent.soft_skills_avg}%</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${getProgressColor(agent.soft_skills_avg)}`}
                        style={{ width: `${agent.soft_skills_avg}%` }}
                      />
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="space-y-1 w-24">
                    <div className="flex justify-between text-xs">
                      <span>{agent.process_avg}%</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${getProgressColor(agent.process_avg)}`}
                        style={{ width: `${agent.process_avg}%` }}
                      />
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-center">
                  {agent.coaching_tickets > 0 ? (
                    <Badge variant={agent.coaching_tickets > 2 ? "destructive" : "secondary"}>
                      {agent.coaching_tickets}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
                <TableCell className="text-right text-sm text-muted-foreground">
                  {agent.last_audit_date}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
