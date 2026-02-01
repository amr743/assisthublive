import { useState, useMemo } from 'react';
import { Search, UserPlus, MoreVertical, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { mockAgents } from '@/data/mockData';
import { useAuth } from '@/contexts/AuthContext';
import { searchQuerySchema } from '@/lib/validations';

export default function Team() {
  const { role, profile } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');

  // Filter agents based on role - for demo, show all if no team_id match
  const isHigherManagement = ['business_line_manager', 'operation_manager', 'admin'].includes(role);
  const agents = useMemo(() => {
    if (isHigherManagement) return mockAgents;
    const teamAgents = mockAgents.filter(a => a.teamId === profile?.team_id);
    return teamAgents.length > 0 ? teamAgents : mockAgents;
  }, [isHigherManagement, profile?.team_id]);

  // Sanitize search query
  const sanitizedQuery = useMemo(() => {
    const result = searchQuerySchema.safeParse(searchQuery);
    return result.success ? result.data : '';
  }, [searchQuery]);

  const filteredAgents = agents.filter(agent =>
    agent.name.toLowerCase().includes(sanitizedQuery.toLowerCase()) ||
    agent.email.toLowerCase().includes(sanitizedQuery.toLowerCase())
  );

  const getPerformanceTrend = (score: number) => {
    if (score >= 85) return { icon: TrendingUp, color: 'text-success', label: 'Excellent' };
    if (score >= 70) return { icon: Minus, color: 'text-warning', label: 'Good' };
    return { icon: TrendingDown, color: 'text-destructive', label: 'Needs Improvement' };
  };

  const teamStats = {
    totalAgents: agents.length,
    avgPerformance: Math.round(agents.reduce((sum, a) => sum + a.performanceScore, 0) / agents.length),
    avgSatisfaction: (agents.reduce((sum, a) => sum + a.customerSatisfaction, 0) / agents.length).toFixed(1),
    totalCalls: agents.reduce((sum, a) => sum + a.callsHandled, 0)
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            {isHigherManagement ? 'All Teams' : 'My Team'}
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage team members and monitor performance
          </p>
        </div>
        <Button className="gap-2">
          <UserPlus className="h-4 w-4" />
          Add Member
        </Button>
      </div>

      {/* Team Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Total Agents</p>
            <p className="text-3xl font-bold text-foreground">{teamStats.totalAgents}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Avg Performance</p>
            <p className="text-3xl font-bold text-primary">{teamStats.avgPerformance}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Avg Satisfaction</p>
            <p className="text-3xl font-bold text-accent">{teamStats.avgSatisfaction}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Total Calls</p>
            <p className="text-3xl font-bold text-foreground">{teamStats.totalCalls}</p>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search team members..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
          maxLength={200}
        />
      </div>

      {/* Team Members Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredAgents.map((agent) => {
          const trend = getPerformanceTrend(agent.performanceScore);
          const TrendIcon = trend.icon;
          
          return (
            <Card key={agent.id} className="hover:shadow-md transition-shadow">
              <CardContent className="pt-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-12 w-12">
                      <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                        {agent.name.split(' ').map(n => n[0]).join('')}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <h3 className="font-semibold text-foreground">{agent.name}</h3>
                      <p className="text-sm text-muted-foreground">{agent.email}</p>
                    </div>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem>View Profile</DropdownMenuItem>
                      <DropdownMenuItem>View Calls</DropdownMenuItem>
                      <DropdownMenuItem>Schedule Coaching</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm text-muted-foreground">Performance</span>
                      <div className="flex items-center gap-1">
                        <TrendIcon className={`h-4 w-4 ${trend.color}`} />
                        <span className="text-sm font-semibold text-foreground">{agent.performanceScore}%</span>
                      </div>
                    </div>
                    <Progress value={agent.performanceScore} className="h-2" />
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-2">
                    <div>
                      <p className="text-xs text-muted-foreground">Calls</p>
                      <p className="font-semibold text-foreground">{agent.callsHandled}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Avg Time</p>
                      <p className="font-semibold text-foreground">{agent.avgHandleTime}m</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">CSAT</p>
                      <p className="font-semibold text-foreground">{agent.customerSatisfaction}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Referral</p>
                      <p className="font-semibold text-foreground">{agent.referralScore}%</p>
                    </div>
                  </div>

                  <Badge variant="outline" className={`${trend.color} border-current/20 bg-current/5`}>
                    {trend.label}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {filteredAgents.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">No team members found.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
