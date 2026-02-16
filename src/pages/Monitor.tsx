import { useState } from 'react';
import { Monitor as MonitorIcon } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CallUploadTab } from '@/components/monitor/CallUploadTab';
import { RemarkAuditTab } from '@/components/monitor/RemarkAuditTab';
import { QualityScorecardTab } from '@/components/monitor/QualityScorecardTab';
import { CoachingTicketTab } from '@/components/monitor/CoachingTicketTab';
import { PersistentAudioBar } from '@/components/monitor/PersistentAudioBar';
import { DiagnosticsPanel } from '@/components/monitor/DiagnosticsPanel';
import { MonitorAudioProvider } from '@/contexts/MonitorAudioContext';
import { CoachingPoint } from '@/components/monitor/CoachingPointsList';
import { ActionItem } from '@/components/monitor/ActionItemsList';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useAuditLog } from '@/hooks/useAuditLog';
import { useApiDiagnostics } from '@/hooks/useApiDiagnostics';

interface ScorecardItemData {
  passed: boolean | null;
  notes: string;
}

export default function Monitor() {
  const [activeTab, setActiveTab] = useState('upload');
  const { logAction } = useAuditLog();
  const { apiCalls, clearLogs, addLog } = useApiDiagnostics();

  // Call Upload & Analysis State
  const [auditData, setAuditData] = useState({
    audioUrl: '',
    audioStoragePath: '',
    agentId: '',
    agentName: '',
    studentId: '',
    studentName: '',
    customerId: null as string | null,
    transcript: '',
    analysis: null as any,
  });

  // Remark Audit State
  const [remarkData, setRemarkData] = useState({
    screenshotUrl: '',
    screenshotBase64: '',
    remarkAnalysis: null as any,
    manualRemarkText: '',
  });

  // Scorecard State
  const [scorecardData, setScorecardData] = useState<Record<string, ScorecardItemData>>({});

  // Coaching State
  const [coachingData, setCoachingData] = useState({
    points: [] as CoachingPoint[],
    actionItems: [] as ActionItem[],
    coachingMinutes: 15,
  });

  // Calculate overall score from scorecard (weighted)
  const calculateOverallScore = () => {
    const items = Object.values(scorecardData);
    const evaluated = items.filter((i) => i.passed !== null);
    const passed = evaluated.filter((i) => i.passed === true);
    return evaluated.length > 0 ? Math.round((passed.length / evaluated.length) * 100) : 0;
  };

  // Save a call_audits record and return the audit id
  const saveCallAuditRecord = async (): Promise<string | null> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !auditData.agentId) return null;

      const overallScore = calculateOverallScore();

      const { data: audit, error } = await supabase
        .from('call_audits')
        .insert({
          auditor_id: user.id,
          agent_id: auditData.agentId,
          customer_id: auditData.customerId || null,
          student_id: auditData.studentId || null,
          audio_url: auditData.audioUrl || null,
          transcript: auditData.transcript || null,
          ai_analysis: auditData.analysis || null,
          remark_screenshot_url: remarkData.screenshotUrl || null,
          remark_audit_result: remarkData.remarkAnalysis || null,
          scorecard_data: scorecardData as any,
          coaching_data: coachingData as any,
          overall_score: overallScore,
          status: 'completed' as const,
        } as any)
        .select('id')
        .single();

      if (error) {
        console.error('Error saving call audit:', error);
        return null;
      }
      return audit?.id || null;
    } catch (err) {
      console.error('Error saving call audit:', err);
      return null;
    }
  };

  const handleCoachingSubmit = async () => {
    logAction('submit_coaching_ticket', `Coaching ticket submitted for ${auditData.agentName}`, 'coaching_ticket', undefined, {
      agentId: auditData.agentId,
      agentName: auditData.agentName,
      overallScore: calculateOverallScore(),
    });

    // Reset form after successful submission
    setAuditData({
      audioUrl: '',
      audioStoragePath: '',
      agentId: '',
      agentName: '',
      studentId: '',
      studentName: '',
      customerId: null,
      transcript: '',
      analysis: null,
    });
    setRemarkData({
      screenshotUrl: '',
      screenshotBase64: '',
      remarkAnalysis: null,
      manualRemarkText: '',
    });
    setScorecardData({});
    setCoachingData({
      points: [],
      actionItems: [],
      coachingMinutes: 15,
    });
    setActiveTab('upload');

    toast({
      title: 'Audit complete',
      description: 'Coaching ticket submitted and form reset for new audit.',
    });
  };

  return (
    <MonitorAudioProvider>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
            <MonitorIcon className="h-8 w-8" />
            51Talk Quality Analyst
          </h1>
          <p className="text-muted-foreground">
            AI-powered call quality analysis for 51Talk Adult LOB
          </p>
        </div>

        {/* Persistent audio player bar - stays visible across all tabs */}
        <PersistentAudioBar />

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="upload">Call Upload & Analysis</TabsTrigger>
            <TabsTrigger value="remark">AI Remark Audit</TabsTrigger>
            <TabsTrigger value="scorecard">Quality Scorecard</TabsTrigger>
            <TabsTrigger value="coaching">Coaching Ticket</TabsTrigger>
          </TabsList>

          <TabsContent value="upload" className="mt-6">
            <CallUploadTab
              auditData={auditData}
              onUpdate={(data) => setAuditData((prev) => ({ ...prev, ...data }))}
              onApiCall={addLog}
              onFullAuditComplete={(result) => {
                if (result.scorecardData) {
                  const mapped: Record<string, { passed: boolean | null; notes: string }> = {};
                  Object.entries(result.scorecardData).forEach(([key, val]: [string, any]) => {
                    mapped[key] = { passed: val.passed ?? null, notes: val.notes || '' };
                  });
                  setScorecardData(mapped);
                }
                if (result.coaching) {
                  const points = (result.coaching.coaching_points || []).map((p: any) => ({
                    id: crypto.randomUUID(),
                    title: p.title,
                    description: p.description,
                    priority: p.priority || 'medium',
                    category: p.category || 'soft_skills',
                  }));
                  const actionItems = (result.coaching.action_items || []).map((a: any) => ({
                    id: crypto.randomUUID(),
                    action: a.action,
                    due_in_days: a.due_in_days || 7,
                    measurable_outcome: a.measurable_outcome || '',
                  }));
                  setCoachingData({
                    points,
                    actionItems,
                    coachingMinutes: result.coaching.estimated_minutes || 15,
                  });
                }
                // Auto-advance to scorecard tab after full audit
                setActiveTab('scorecard');
              }}
            />
          </TabsContent>

          <TabsContent value="remark" className="mt-6">
            <RemarkAuditTab
              auditData={remarkData}
              onUpdate={(data) => setRemarkData((prev) => ({ ...prev, ...data }))}
            />
          </TabsContent>

          <TabsContent value="scorecard" className="mt-6">
            <QualityScorecardTab
              scorecardData={scorecardData}
              analysis={auditData.analysis}
              onScorecardChange={setScorecardData}
            />
          </TabsContent>

          <TabsContent value="coaching" className="mt-6">
            <CoachingTicketTab
              auditData={{
                agentId: auditData.agentId,
                agentName: auditData.agentName,
                analysis: auditData.analysis,
                overallScore: calculateOverallScore(),
                audioUrl: auditData.audioUrl,
                transcript: auditData.transcript,
                screenshotUrl: remarkData.screenshotUrl,
              }}
              scorecardData={scorecardData}
              coachingData={coachingData}
              onCoachingChange={(data) => setCoachingData((prev) => ({ ...prev, ...data }))}
              onSubmit={handleCoachingSubmit}
              saveCallAudit={saveCallAuditRecord}
            />
          </TabsContent>
        </Tabs>

        {/* Admin-only diagnostics panel */}
        <DiagnosticsPanel apiCalls={apiCalls} onClearLogs={clearLogs} />
      </div>
    </MonitorAudioProvider>
  );
}
