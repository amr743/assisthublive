import { useState, useEffect } from 'react';
import { BookOpen, Users, Award, ClipboardCheck, Target, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { cn } from '@/lib/utils';
import { DPRReportTable } from './DPRReportTable';
import { SOPBreakdownCard } from './SOPBreakdownCard';
import { ExportReportsPanel } from './ExportReportsPanel';
import { MetricDetailDialog, DPRRecord } from './MetricDetailDialog';

interface TeamMemberMetrics {
  user_id: string;
  name: string;
  classConsumption: number;
  referrals: number;
  qualityScore: number;
  sopScore: number;
  firstCallPct: number;
  absencePct: number;
  classInterruptionPct: number;
}

interface SmallTeamSummary {
  totalMembers: number;
  avgClassConsumption: number;
  avgReferrals: number;
  avgQualityScore: number;
  avgSOPScore: number;
  avgFirstCallPct: number;
  avgAbsencePct: number;
  avgClassInterruptionPct: number;
}

export function SmallTeamView() {
  const { user, role } = useAuth();
  const [teamMembers, setTeamMembers] = useState<TeamMemberMetrics[]>([]);
  const [smallTeamIds, setSmallTeamIds] = useState<string[]>([]);
  const [isUsingDemoData, setIsUsingDemoData] = useState(false);
  const [dialogType, setDialogType] = useState<'sop' | 'class_consumption' | 'referrals' | null>(null);
  const [dprData, setDprData] = useState<DPRRecord[]>([]);
  const [summary, setSummary] = useState<SmallTeamSummary>({
    totalMembers: 0,
    avgClassConsumption: 0,
    avgReferrals: 0,
    avgQualityScore: 0,
    avgSOPScore: 0,
    avgFirstCallPct: 0,
    avgAbsencePct: 0,
    avgClassInterruptionPct: 0,
  });

  useEffect(() => {
    if (user) {
      fetchSmallTeamMetrics();
    }
  }, [user]);

  const fetchSmallTeamMetrics = async () => {
    if (!user) return;

    // Get small team member IDs using RPC function
    const { data: memberIds } = await supabase.rpc('get_small_team_members', { _user_id: user.id });

    if (!memberIds || memberIds.length === 0) {
      // Use mock data for demo and flag it
      setIsUsingDemoData(true);
      setMockData();
      return;
    }
    
    setIsUsingDemoData(false);

    setSmallTeamIds(memberIds);

    // Fetch profiles for team members
    const { data: teamProfiles } = await supabase
      .from('profiles')
      .select('user_id, name')
      .in('user_id', memberIds);

    if (!teamProfiles || teamProfiles.length === 0) {
      setIsUsingDemoData(true);
      setMockData();
      return;
    }

    // Fetch metrics for team members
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
        firstCallPct: Number(metrics?.sop_first_call_ontime_pct) || 0,
        absencePct: Number(metrics?.sop_absence_ontime_pct) || 0,
        classInterruptionPct: Number(metrics?.sop_class_interruption_ontime_pct) || 0,
      };
    });

    setTeamMembers(members);
    calculateSummary(members);
  };

  const setMockData = () => {
    const mockMembers: TeamMemberMetrics[] = [
      { user_id: '1', name: 'Ahmed Hassan', classConsumption: 72, referrals: 15, qualityScore: 88, sopScore: 92, firstCallPct: 95, absencePct: 88, classInterruptionPct: 90 },
      { user_id: '2', name: 'Fatima Mohamed', classConsumption: 65, referrals: 12, qualityScore: 82, sopScore: 88, firstCallPct: 90, absencePct: 85, classInterruptionPct: 88 },
      { user_id: '3', name: 'Omar Ali', classConsumption: 58, referrals: 8, qualityScore: 75, sopScore: 85, firstCallPct: 87, absencePct: 82, classInterruptionPct: 85 },
      { user_id: '4', name: 'Sara Ahmed', classConsumption: 70, referrals: 14, qualityScore: 90, sopScore: 95, firstCallPct: 98, absencePct: 92, classInterruptionPct: 94 },
      { user_id: '5', name: 'Mahmoud Ibrahim', classConsumption: 52, referrals: 6, qualityScore: 68, sopScore: 78, firstCallPct: 80, absencePct: 75, classInterruptionPct: 78 },
    ];
    setTeamMembers(mockMembers);
    setSmallTeamIds(mockMembers.map(m => m.user_id));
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
      avgFirstCallPct: Math.round(members.reduce((sum, m) => sum + m.firstCallPct, 0) / members.length),
      avgAbsencePct: Math.round(members.reduce((sum, m) => sum + m.absencePct, 0) / members.length),
      avgClassInterruptionPct: Math.round(members.reduce((sum, m) => sum + m.classInterruptionPct, 0) / members.length),
    });
  };

  const getScoreColor = (score: number, target: number = 80) => {
    if (score >= target) return 'text-emerald-600';
    if (score >= target - 10) return 'text-amber-600';
    return 'text-destructive';
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold">My Small Team</h2>
            {isUsingDemoData && (
              <Badge variant="outline" className="bg-warning/10 text-warning border-warning/20">
                Demo Data
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground text-sm">
            Performance overview of agents under your supervision
          </p>
        </div>
        <ExportReportsPanel />
      </div>
      
      {isUsingDemoData && (
        <Alert className="bg-warning/5 border-warning/20">
          <AlertCircle className="h-4 w-4 text-warning" />
          <AlertDescription className="text-warning">
            Showing sample data. Assign team members to your small team to see real metrics.
          </AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="summary" className="space-y-4">
        <TabsList>
          <TabsTrigger value="summary">Summary View</TabsTrigger>
          <TabsTrigger value="dpr">Detailed DPR</TabsTrigger>
          <TabsTrigger value="sop">SOP Breakdown</TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="space-y-6">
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
        </TabsContent>

        <TabsContent value="dpr" className="space-y-6">
          <DPRReportTable 
            title="Small Team DPR Report"
            agentIds={smallTeamIds.length > 0 ? smallTeamIds : undefined}
          />
        </TabsContent>

        <TabsContent value="sop" className="space-y-6">
          <SOPBreakdownCard 
            sops={[
              { name: 'First Call', total: teamMembers.length * 10, onTimePct: summary.avgFirstCallPct },
              { name: 'Absence Warning', total: teamMembers.length * 5, onTimePct: summary.avgAbsencePct },
              { name: 'Class Interruption', total: teamMembers.length * 5, onTimePct: summary.avgClassInterruptionPct },
            ]}
            sopTotalScore={summary.avgSOPScore}
            avgOnTimePct={summary.avgSOPScore}
            totalSOPs={teamMembers.length * 20}
          />

          {/* Individual SOP Details */}
          <Card>
            <CardHeader>
              <CardTitle>Individual SOP Breakdown</CardTitle>
              <CardDescription>Detailed SOP metrics per team member</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Agent Name</TableHead>
                    <TableHead className="text-center">First Call %</TableHead>
                    <TableHead className="text-center">Absence %</TableHead>
                    <TableHead className="text-center">Class Interruption %</TableHead>
                    <TableHead className="text-center">SOP Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teamMembers.map((member) => (
                    <TableRow key={member.user_id}>
                      <TableCell className="font-medium">{member.name}</TableCell>
                      <TableCell className="text-center">
                        <span className={getScoreColor(member.firstCallPct, 85)}>
                          {member.firstCallPct}%
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={getScoreColor(member.absencePct, 85)}>
                          {member.absencePct}%
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={getScoreColor(member.classInterruptionPct, 85)}>
                          {member.classInterruptionPct}%
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={cn("font-semibold", getScoreColor(member.sopScore, 85))}>
                          {member.sopScore}%
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
