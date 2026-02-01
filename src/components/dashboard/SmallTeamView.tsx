import { useState, useEffect } from 'react';
import { BookOpen, Users, Award, ClipboardCheck, TrendingUp, Target } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';

interface TeamMemberMetrics {
  user_id: string;
  name: string;
  classConsumption: number;
  referrals: number;
  qualityScore: number;
  sopScore: number;
}

interface SmallTeamSummary {
  totalMembers: number;
  avgClassConsumption: number;
  avgReferrals: number;
  avgQualityScore: number;
  avgSOPScore: number;
}

export function SmallTeamView() {
  const { user, role } = useAuth();
  const [teamMembers, setTeamMembers] = useState<TeamMemberMetrics[]>([]);
  const [summary, setSummary] = useState<SmallTeamSummary>({
    totalMembers: 0,
    avgClassConsumption: 0,
    avgReferrals: 0,
    avgQualityScore: 0,
    avgSOPScore: 0,
  });

  useEffect(() => {
    if (user) {
      fetchSmallTeamMetrics();
    }
  }, [user]);

  const fetchSmallTeamMetrics = async () => {
    if (!user) return;

    // Get the user's team_id
    const { data: profile } = await supabase
      .from('profiles')
      .select('team_id')
      .eq('user_id', user.id)
      .single();

    if (!profile?.team_id) {
      // Use mock data for demo
      setMockData();
      return;
    }

    // Fetch team members
    const { data: teamProfiles } = await supabase
      .from('profiles')
      .select('user_id, name')
      .eq('team_id', profile.team_id);

    if (!teamProfiles || teamProfiles.length === 0) {
      setMockData();
      return;
    }

    // Fetch metrics for team members
    const memberIds = teamProfiles.map(p => p.user_id);
    
    const { data: metricsData } = await supabase
      .from('agent_metrics')
      .select('*')
      .in('user_id', memberIds);

    const { data: audits } = await supabase
      .from('call_audits')
      .select('agent_id, overall_score')
      .in('agent_id', memberIds)
      .not('overall_score', 'is', null);

    const members: TeamMemberMetrics[] = teamProfiles.map(profile => {
      const metrics = metricsData?.find(m => m.user_id === profile.user_id);
      const memberAudits = audits?.filter(a => a.agent_id === profile.user_id) || [];
      const avgQuality = memberAudits.length > 0
        ? Math.round(memberAudits.reduce((sum, a) => sum + (a.overall_score || 0), 0) / memberAudits.length)
        : 0;

      return {
        user_id: profile.user_id,
        name: profile.name,
        classConsumption: Number(metrics?.class_12_plus_pct) || 0,
        referrals: metrics?.referral_leads_achieved || 0,
        qualityScore: avgQuality,
        sopScore: Number(metrics?.sop_avg_ontime_pct) || 0,
      };
    });

    setTeamMembers(members);
    calculateSummary(members);
  };

  const setMockData = () => {
    const mockMembers: TeamMemberMetrics[] = [
      { user_id: '1', name: 'Ahmed Hassan', classConsumption: 72, referrals: 15, qualityScore: 88, sopScore: 92 },
      { user_id: '2', name: 'Fatima Mohamed', classConsumption: 65, referrals: 12, qualityScore: 82, sopScore: 88 },
      { user_id: '3', name: 'Omar Ali', classConsumption: 58, referrals: 8, qualityScore: 75, sopScore: 85 },
      { user_id: '4', name: 'Sara Ahmed', classConsumption: 70, referrals: 14, qualityScore: 90, sopScore: 95 },
      { user_id: '5', name: 'Mahmoud Ibrahim', classConsumption: 52, referrals: 6, qualityScore: 68, sopScore: 78 },
    ];
    setTeamMembers(mockMembers);
    calculateSummary(mockMembers);
  };

  const calculateSummary = (members: TeamMemberMetrics[]) => {
    if (members.length === 0) return;

    setSummary({
      totalMembers: members.length,
      avgClassConsumption: Math.round(members.reduce((sum, m) => sum + m.classConsumption, 0) / members.length),
      avgReferrals: Math.round(members.reduce((sum, m) => sum + m.referrals, 0) / members.length),
      avgQualityScore: Math.round(members.reduce((sum, m) => sum + m.qualityScore, 0) / members.length),
      avgSOPScore: Math.round(members.reduce((sum, m) => sum + m.sopScore, 0) / members.length),
    });
  };

  const getScoreColor = (score: number, target: number = 80) => {
    if (score >= target) return 'text-emerald-600';
    if (score >= target - 10) return 'text-amber-600';
    return 'text-destructive';
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold mb-4">My Small Team</h2>
        <p className="text-muted-foreground text-sm mb-6">
          Performance overview of agents under your supervision
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Team Members</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.totalMembers}</div>
            <p className="text-xs text-muted-foreground">Agents supervised</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Class Consumption</CardTitle>
            <BookOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={cn("text-2xl font-bold", getScoreColor(summary.avgClassConsumption, 65))}>
              {summary.avgClassConsumption}%
            </div>
            <Progress value={summary.avgClassConsumption} className="h-2 mt-2" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Referrals</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.avgReferrals}</div>
            <p className="text-xs text-muted-foreground">Per agent</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Quality Score</CardTitle>
            <Award className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={cn("text-2xl font-bold", getScoreColor(summary.avgQualityScore))}>
              {summary.avgQualityScore}%
            </div>
            <Progress value={summary.avgQualityScore} className="h-2 mt-2" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg SOP Score</CardTitle>
            <ClipboardCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={cn("text-2xl font-bold", getScoreColor(summary.avgSOPScore, 85))}>
              {summary.avgSOPScore}%
            </div>
            <Progress value={summary.avgSOPScore} className="h-2 mt-2" />
          </CardContent>
        </Card>
      </div>

      {/* Team Members Table */}
      <Card>
        <CardHeader>
          <CardTitle>Team Members Performance</CardTitle>
          <CardDescription>Individual metrics for each team member</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Agent Name</TableHead>
                <TableHead className="text-center">Class Consumption</TableHead>
                <TableHead className="text-center">Referrals</TableHead>
                <TableHead className="text-center">Quality Score</TableHead>
                <TableHead className="text-center">SOP Score</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {teamMembers.map((member) => (
                <TableRow key={member.user_id}>
                  <TableCell className="font-medium">{member.name}</TableCell>
                  <TableCell className="text-center">
                    <span className={getScoreColor(member.classConsumption, 65)}>
                      {member.classConsumption}%
                    </span>
                  </TableCell>
                  <TableCell className="text-center">{member.referrals}</TableCell>
                  <TableCell className="text-center">
                    <span className={getScoreColor(member.qualityScore)}>
                      {member.qualityScore}%
                    </span>
                  </TableCell>
                  <TableCell className="text-center">
                    <span className={getScoreColor(member.sopScore, 85)}>
                      {member.sopScore}%
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
