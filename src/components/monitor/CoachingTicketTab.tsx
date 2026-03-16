import { useState, useEffect } from 'react';
import { Send, Wand2, Loader2, Clock, Award, ShieldCheck, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { CoachingPointsList, CoachingPoint } from './CoachingPointsList';
import { ActionItemsList, ActionItem } from './ActionItemsList';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { parseEdgeFunctionError } from '@/hooks/useApiDiagnostics';

interface CoachingTicketTabProps {
  auditData: {
    agentId: string;
    agentName: string;
    agentCrmName?: string;
    analysis: any;
    overallScore: number;
    audioUrl?: string;
    audioStoragePath?: string;
    transcript?: string;
    studentId?: string;
    studentName?: string;
    customerId?: string | null;
    remarkScreenshotUrl?: string;
    remarkAnalysis?: any;
    scorecardData?: Record<string, any>;
  };
  coachingData: {
    points: CoachingPoint[];
    actionItems: ActionItem[];
    coachingMinutes: number;
  };
  onCoachingChange: (data: Partial<CoachingTicketTabProps['coachingData']>) => void;
  onSubmit: () => void;
}

export function CoachingTicketTab({
  auditData,
  coachingData,
  onCoachingChange,
  onSubmit,
}: CoachingTicketTabProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isValidated, setIsValidated] = useState(false);

  // Reset validation when coaching points change externally
  const hasAIPoints = coachingData.points.length > 0;

  // Auto-populate coaching points from v2.2 coaching auto-flags
  const getAutoFlagPoints = (): CoachingPoint[] => {
    const analysis = auditData.analysis;
    if (!analysis?.coaching_auto_flags) return [];

    const flagPoints: CoachingPoint[] = [];
    const flags = analysis.coaching_auto_flags;

    if (flags.care_sequence_violation) {
      flagPoints.push({
        id: crypto.randomUUID(),
        title: 'CARE Sequence Training',
        description: 'Agent offered solution before completing CARE sequence (Confirm → Acknowledge → Reassure → Explain). Practice confirming customer emotions before proposing solutions.',
        priority: 'high',
        category: 'soft_skills',
      });
    }

    if (flags.below_3_discovery_questions) {
      flagPoints.push({
        id: crypto.randomUUID(),
        title: 'Discovery Question Technique',
        description: 'Agent asked fewer than 3 discovery questions before proposing a solution. Practice asking at least 3 clarifying questions to fully understand customer needs.',
        priority: 'high',
        category: 'process_compliance',
      });
    }

    if (flags.missing_ownership) {
      flagPoints.push({
        id: crypto.randomUUID(),
        title: 'Ownership & Accountability',
        description: 'Agent did not clearly state ownership or timeline for resolution. Practice using phrases like "I will personally ensure..." and providing specific follow-up timelines.',
        priority: 'medium',
        category: 'soft_skills',
      });
    }

    if (flags.low_empathy_signals) {
      flagPoints.push({
        id: crypto.randomUUID(),
        title: 'Empathy Expression',
        description: 'Low empathy signals detected in the call. Practice using empathy phrases like "I understand how frustrating..." instead of sympathy or premature apologies.',
        priority: 'medium',
        category: 'soft_skills',
      });
    }

    if (flags.sla_breach_detected) {
      flagPoints.push({
        id: crypto.randomUUID(),
        title: 'SLA Compliance',
        description: 'One or more SLA requirements were not met. Review SLA timelines for follow-ups, remarks, and escalations.',
        priority: 'high',
        category: 'process_compliance',
      });
    }

    return flagPoints;
  };

  const handleGenerateCoaching = async () => {
    if (!auditData.analysis) {
      toast({
        title: 'No analysis available',
        description: 'Run call analysis first to generate coaching points.',
        variant: 'destructive',
      });
      return;
    }

    setIsGenerating(true);
    try {
      // First, add any auto-flags from v2.2 analysis
      const autoFlagPoints = getAutoFlagPoints();
      
      const { data, error } = await supabase.functions.invoke('generate-coaching-points', {
        body: {
          analysis: auditData.analysis,
          agent_name: auditData.agentName,
        },
      });

      if (error) throw error;

      const coaching = data.coaching;
      
      // Map to our format
      const aiPoints: CoachingPoint[] = (coaching.coaching_points || []).map((p: any) => ({
        id: crypto.randomUUID(),
        title: p.title,
        description: p.description,
        priority: p.priority,
        category: p.category,
      }));

      // Merge auto-flag points with AI-generated points (auto-flags first, higher priority)
      const mergedPoints = [...autoFlagPoints, ...aiPoints.filter(
        aiPoint => !autoFlagPoints.some(fp => fp.title === aiPoint.title)
      )];

      const actionItems: ActionItem[] = (coaching.action_items || []).map((a: any) => ({
        id: crypto.randomUUID(),
        action: a.action,
        due_in_days: a.due_in_days || 7,
        measurable_outcome: a.measurable_outcome || '',
      }));

      onCoachingChange({
        points: mergedPoints,
        actionItems,
        coachingMinutes: coaching.estimated_minutes || 15,
      });

      setIsValidated(false); // Reset validation on new generation

      toast({
        title: 'Coaching points generated',
        description: `${autoFlagPoints.length} auto-flags + ${aiPoints.length} AI recommendations. Review and adjust as needed.`,
      });
    } catch (error: any) {
      console.error('Generate coaching error:', error);
      toast({
        title: 'Generation failed',
        description: parseEdgeFunctionError(error),
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = async () => {
    if (!auditData.agentId) {
      toast({
        title: 'No agent selected',
        description: 'Please select an agent to receive this coaching ticket.',
        variant: 'destructive',
      });
      return;
    }

    if (coachingData.points.length === 0) {
      toast({
        title: 'No coaching points',
        description: 'Add at least one coaching point before submitting.',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Create call_audits record with all artifacts
      const { data: auditRecord, error: auditError } = await supabase
        .from('call_audits')
        .insert([{
          agent_id: auditData.agentId,
          auditor_id: user.id,
          audio_url: auditData.audioStoragePath || null,
          transcript: auditData.transcript || null,
          ai_analysis: auditData.analysis || null,
          scorecard_data: auditData.scorecardData || null,
          remark_screenshot_url: auditData.remarkScreenshotUrl || null,
          remark_audit_result: auditData.remarkAnalysis || null,
          overall_score: auditData.overallScore,
          customer_id: auditData.customerId || null,
          student_id: auditData.studentId || null,
          status: 'completed' as const,
        }])
        .select()
        .single();

      if (auditError) throw auditError;

      // Get auditor profile for email
      const { data: auditorProfile } = await supabase
        .from('profiles')
        .select('name, email')
        .eq('user_id', user.id)
        .single();

      // Get agent profile for email notification
      const { data: agentProfile } = await supabase
        .from('profiles')
        .select('name, email')
        .eq('user_id', auditData.agentId)
        .single();

      const { error } = await supabase.from('coaching_tickets').insert([{
        agent_id: auditData.agentId,
        created_by: user.id,
        audit_id: auditRecord.id,
        coaching_points: coachingData.points as unknown as any,
        action_items: coachingData.actionItems as unknown as any,
        coaching_minutes: coachingData.coachingMinutes,
        status: 'pending' as const,
      }]);

      if (error) throw error;

      // Sync quality score to DPR and agent_metrics
      try {
        const { data: allAudits } = await supabase
          .from('call_audits')
          .select('overall_score')
          .eq('agent_id', auditData.agentId)
          .not('overall_score', 'is', null);

        if (allAudits && allAudits.length > 0) {
          const avgScore = allAudits.reduce((s, a) => s + (a.overall_score || 0), 0) / allAudits.length;
          const totalAudits = allAudits.length;
          const roundedScore = Math.round(avgScore * 10) / 10;

          await supabase
            .from('dpr_reports')
            .update({ quality_score: roundedScore, total_audits: totalAudits })
            .eq('agent_id', auditData.agentId)
            .order('report_date', { ascending: false })
            .limit(1);

          await supabase
            .from('agent_metrics')
            .update({ quality_score_avg: roundedScore, total_audits: totalAudits })
            .eq('user_id', auditData.agentId);

          console.log(`Quality score synced: ${roundedScore}% (${totalAudits} audits)`);
        }
      } catch (syncError) {
        console.error('Quality score sync failed:', syncError);
      }

      // Send email notification for low scores (below 70%)
      if (agentProfile?.email && auditData.overallScore < 70) {
        try {
          await supabase.functions.invoke('send-coaching-notification', {
            body: {
              agent_id: auditData.agentId,
              agent_name: agentProfile.name || auditData.agentName,
              agent_email: agentProfile.email,
              overall_score: auditData.overallScore,
              coaching_points: coachingData.points,
              coaching_minutes: coachingData.coachingMinutes,
              auditor_name: auditorProfile?.name || 'Quality Analyst',
            },
          });
          console.log('Email notification sent for low score');
        } catch (emailError) {
          console.error('Failed to send email notification:', emailError);
          // Don't fail the whole submission if email fails
        }
      }

      toast({
        title: 'Coaching ticket submitted',
        description: `Ticket sent to ${auditData.agentName}'s Coaching Hub.${auditData.overallScore < 70 && agentProfile?.email ? ' Email notification sent.' : ''}`,
      });

      onSubmit();
    } catch (error: any) {
      console.error('Submit ticket error:', error);
      toast({
        title: 'Submission failed',
        description: parseEdgeFunctionError(error),
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Card */}
      <Card className="bg-gradient-to-r from-primary/10 to-primary/5">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Coaching Ticket for</p>
              <p className="text-xl font-bold">{auditData.agentName || 'No agent selected'}</p>
              {auditData.agentCrmName && (
                <Badge variant="outline" className="mt-1 text-xs">
                  CRM: {auditData.agentCrmName}
                </Badge>
              )}
            </div>
            <div className="text-right">
              <div className="flex items-center gap-2 justify-end">
                <Award className="h-5 w-5 text-primary" />
                <span className={`text-2xl font-bold ${auditData.overallScore >= 75 ? 'text-green-600' : auditData.overallScore >= 50 ? 'text-yellow-600' : 'text-red-600'}`}>
                  {auditData.overallScore}%
                </span>
              </div>
              <p className="text-xs text-muted-foreground">Quality Score</p>
            </div>
          </div>
          <Progress value={auditData.overallScore} className="h-2 mt-3" />
        </CardContent>
      </Card>

      {/* Coaching Minutes */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Coaching Session
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <Label htmlFor="minutes">Estimated Duration</Label>
            <Input
              id="minutes"
              type="number"
              value={coachingData.coachingMinutes}
              onChange={(e) => onCoachingChange({ coachingMinutes: parseInt(e.target.value) || 0 })}
              className="w-24"
            />
            <span className="text-sm text-muted-foreground">minutes</span>
          </div>
        </CardContent>
      </Card>

      {/* Generate Button */}
      {auditData.analysis && (
        <Button
          onClick={handleGenerateCoaching}
          disabled={isGenerating}
          variant="outline"
          className="w-full"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Generating...
            </>
          ) : (
            <>
              <Wand2 className="h-4 w-4 mr-2" />
              Generate Coaching Points from Analysis
            </>
          )}
        </Button>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* Coaching Points */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Coaching Points</CardTitle>
              {hasAIPoints && (
                <Badge variant={isValidated ? 'default' : 'outline'} className={isValidated ? 'bg-green-600 text-white' : 'border-yellow-500 text-yellow-600'}>
                  {isValidated ? <><ShieldCheck className="h-3 w-3 mr-1" /> Validated</> : 'Pending Review'}
                </Badge>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <CoachingPointsList
              points={coachingData.points}
              onChange={(points) => {
                onCoachingChange({ points });
                setIsValidated(false); // Reset on edit
              }}
            />
          </CardContent>
        </Card>

        {/* Action Items */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Action Items</CardTitle>
          </CardHeader>
          <CardContent>
            <ActionItemsList
              items={coachingData.actionItems}
              onChange={(actionItems) => onCoachingChange({ actionItems })}
            />
          </CardContent>
        </Card>
      </div>

      {/* Validation Banner */}
      {hasAIPoints && !isValidated && (
        <Card className="border-yellow-500/50 bg-yellow-50/50 dark:bg-yellow-900/10">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5 shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                  AI-generated coaching points require validation before submission
                </p>
                <div className="flex items-center gap-2 mt-3">
                  <Checkbox
                    id="validate-coaching"
                    checked={isValidated}
                    onCheckedChange={(checked) => setIsValidated(checked === true)}
                  />
                  <label htmlFor="validate-coaching" className="text-sm cursor-pointer">
                    I have reviewed and validated these coaching points
                  </label>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Submit Button */}
      <Button
        onClick={handleSubmit}
        disabled={isSubmitting || !auditData.agentId || coachingData.points.length === 0 || (hasAIPoints && !isValidated)}
        className="w-full"
        size="lg"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            Submitting...
          </>
        ) : (
          <>
            <Send className="h-4 w-4 mr-2" />
            Submit to Coaching Hub
          </>
        )}
      </Button>
    </div>
  );
}
