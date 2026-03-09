import { useState, useEffect } from 'react';
import { ClipboardCheck, Wand2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { ScorecardCategory } from './ScorecardCategory';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { parseEdgeFunctionError } from '@/hooks/useApiDiagnostics';
import { useAgentQualityScore } from '@/hooks/useAgentQualityScore';

interface Attribute {
  id: string;
  category: string;
  attribute_name: string;
  description: string | null;
  display_order: number;
}

interface ScorecardItemData {
  passed: boolean | null;
  notes: string;
}

interface CoachingReportResult {
  points: { id: string; title: string; description: string; priority: 'high' | 'medium' | 'low'; category: string }[];
  actionItems: { id: string; action: string; due_in_days: number; measurable_outcome: string }[];
  minutes: number;
}

interface QualityScorecardTabProps {
  scorecardData: Record<string, ScorecardItemData>;
  analysis: any;
  remarkAnalysis?: any;
  agentId?: string;
  agentName?: string;
  onScorecardChange: (data: Record<string, ScorecardItemData>) => void;
  onGenerateCoachingReport?: (coaching: CoachingReportResult) => void;
}

export function QualityScorecardTab({
  scorecardData,
  analysis,
  remarkAnalysis,
  agentId,
  agentName,
  onScorecardChange,
  onGenerateCoachingReport,
}: QualityScorecardTabProps) {
  const { averageScore, totalCalls, isLoading: isQualityLoading } = useAgentQualityScore(agentId || null);
  const [attributes, setAttributes] = useState<Attribute[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAutoFilling, setIsAutoFilling] = useState(false);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);

  useEffect(() => {
    const fetchAttributes = async () => {
      try {
        const { data, error } = await supabase
          .from('quality_attributes')
          .select('*')
          .eq('is_active', true)
          .order('display_order');

        if (error) throw error;
        setAttributes(data || []);
      } catch (error: any) {
        console.error('Error fetching attributes:', error);
        toast({
          title: 'Error',
          description: parseEdgeFunctionError(error),
          variant: 'destructive',
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchAttributes();
  }, []);

  // Auto-fill forms_audit attributes when remarkAnalysis is available
  useEffect(() => {
    if (!remarkAnalysis || attributes.length === 0) return;
    
    const formsAuditAttrs = attributes.filter((a) => a.category === 'forms_audit');
    if (formsAuditAttrs.length === 0) return;
    
    // Check if already filled
    const alreadyFilled = formsAuditAttrs.every((a) => scorecardData[a.id]?.passed !== null && scorecardData[a.id]?.passed !== undefined);
    if (alreadyFilled) return;
    
    const remarkScore = remarkAnalysis.overall_score ?? remarkAnalysis.score ?? 0;
    const passed = remarkScore >= 70;
    const summary = remarkAnalysis.summary || remarkAnalysis.overall_summary || `Remark audit score: ${remarkScore}%`;
    
    const updated = { ...scorecardData };
    formsAuditAttrs.forEach((attr) => {
      updated[attr.id] = {
        passed,
        notes: `Remark Audit (${remarkScore}%): ${summary}`,
      };
    });
    onScorecardChange(updated);
  }, [remarkAnalysis, attributes]);

  const handleItemChange = (attributeId: string, data: ScorecardItemData) => {
    onScorecardChange({
      ...scorecardData,
      [attributeId]: data,
    });
  };

  const handleAutoFill = () => {
    if (!analysis?.category_scores && !analysis?.care_scores) {
      toast({
        title: 'No analysis available',
        description: 'Run call analysis first to auto-fill scorecard.',
        variant: 'destructive',
      });
      return;
    }

    setIsAutoFilling(true);
    
    const newScorecardData: Record<string, ScorecardItemData> = {};
    
    // Map analysis items to scorecard attributes
    const itemMappings: Record<string, string[]> = {
      soft_skills: ['showing_empathy', 'acknowledgment', 'reassurance', 'solutions_oriented', 'ownership', 'willingness_to_help'],
      process_compliance: ['policy_mentioning', 'right_system_action', 'solving_concern'],
      forms_audit: ['proper_clear_remark'],
      customer_engagement: ['referral_mention', 'app_guidance', 'first_call_resolution', 'follow_up_booking', 'all_concerns_documented', 'all_actions_documented'],
    };

    attributes.forEach((attr) => {
      // Try to find matching analysis item
      const categoryScore = analysis.category_scores?.[attr.category as keyof typeof analysis.category_scores];
      
      if (categoryScore && 'items' in categoryScore) {
        const items = categoryScore.items as Record<string, { passed: boolean; evidence: string }>;
        // Find matching item by checking attribute name similarity
        const attrKey = attr.attribute_name.toLowerCase().replace(/[^a-z]/g, '_');
        const matchingItem = Object.entries(items).find(([key]) => 
          attrKey.includes(key.replace(/_/g, '')) || key.includes(attrKey.replace(/_/g, ''))
        );
        
        if (matchingItem) {
          newScorecardData[attr.id] = {
            passed: matchingItem[1].passed,
            notes: `AI Analysis: ${matchingItem[1].evidence || 'Auto-filled from analysis'}`,
          };
          return;
        }
      }

      // Fallback: use category score threshold
      const score = analysis.category_scores?.[attr.category as keyof typeof analysis.category_scores]?.score || 
                   analysis.care_scores?.[attr.category as keyof typeof analysis.care_scores]?.score || 0;
      
      newScorecardData[attr.id] = {
        passed: score >= 70,
        notes: `Auto-filled based on AI analysis (${score}% category score)`,
      };
    });

    onScorecardChange(newScorecardData);
    setIsAutoFilling(false);
    
    toast({
      title: 'Scorecard auto-filled',
      description: 'Review and adjust ratings as needed.',
    });
  };

  // Group attributes by category
  const groupedAttributes = attributes.reduce((acc, attr) => {
    if (!acc[attr.category]) acc[attr.category] = [];
    acc[attr.category].push(attr);
    return acc;
  }, {} as Record<string, Attribute[]>);

  // Calculate weighted overall score
  const calculateWeightedScore = () => {
    const categoryWeights: Record<string, number> = {
      soft_skills: 40,
      process_compliance: 30,
      customer_engagement: 20,
      forms_audit: 10,
    };
    
    let totalWeightedScore = 0;
    let totalWeight = 0;

    Object.keys(categoryWeights).forEach((category) => {
      const categoryAttrs = attributes.filter((a) => a.category === category);
      if (categoryAttrs.length === 0) return;
      
      const evaluated = categoryAttrs.filter((a) => scorecardData[a.id]?.passed !== null);
      if (evaluated.length === 0) return;
      
      const passed = evaluated.filter((a) => scorecardData[a.id]?.passed === true);
      const categoryScore = (passed.length / evaluated.length) * 100;
      const weight = categoryWeights[category];
      
      totalWeightedScore += (categoryScore * weight) / 100;
      totalWeight += weight;
    });

    return totalWeight > 0 ? totalWeightedScore : 0;
  };

  const weightedOverallScore = calculateWeightedScore();

  const handleGenerateCoachingReport = async () => {
    if (!onGenerateCoachingReport) return;
    
    setIsGeneratingReport(true);
    try {
      // Build scorecard results summary
      const scorecardResults: Record<string, any> = {};
      Object.keys({ soft_skills: 40, process_compliance: 30, customer_engagement: 20, forms_audit: 10 }).forEach((category) => {
        const categoryAttrs = attributes.filter((a) => a.category === category);
        const evaluated = categoryAttrs.filter((a) => scorecardData[a.id]?.passed !== null);
        const passed = evaluated.filter((a) => scorecardData[a.id]?.passed === true);
        scorecardResults[category] = {
          total: categoryAttrs.length,
          evaluated: evaluated.length,
          passed: passed.length,
          score: evaluated.length > 0 ? Math.round((passed.length / evaluated.length) * 100) : 0,
          items: categoryAttrs.map((a) => ({
            name: a.attribute_name,
            passed: scorecardData[a.id]?.passed ?? null,
            notes: scorecardData[a.id]?.notes || '',
          })),
        };
      });

      const { data, error } = await supabase.functions.invoke('generate-coaching-points', {
        body: {
          analysis,
          scorecard_results: { ...scorecardResults, weighted_score: weightedOverallScore },
          agent_name: agentName || 'Agent',
        },
      });

      if (error) throw error;

      const coaching = data.coaching;
      const points = (coaching.coaching_points || []).map((p: any) => ({
        id: crypto.randomUUID(),
        title: p.title,
        description: p.description,
        priority: p.priority || 'medium',
        category: p.category || 'soft_skills',
      }));
      const actionItems = (coaching.action_items || []).map((a: any) => ({
        id: crypto.randomUUID(),
        action: a.action,
        due_in_days: a.due_in_days || 7,
        measurable_outcome: a.measurable_outcome || '',
      }));

      onGenerateCoachingReport({
        points,
        actionItems,
        minutes: coaching.estimated_minutes || 15,
      });

      toast({
        title: 'AI Coaching Report Generated',
        description: `${points.length} coaching points and ${actionItems.length} action items created.`,
      });
    } catch (error: any) {
      console.error('Error generating coaching report:', error);
      toast({
        title: 'Error generating report',
        description: parseEdgeFunctionError(error),
        variant: 'destructive',
      });
    } finally {
      setIsGeneratingReport(false);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
          <p className="text-sm text-muted-foreground mt-2">Loading scorecard...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Score Summary */}
      <Card className="bg-gradient-to-r from-primary/10 to-primary/5">
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Weighted Quality Score</p>
              <p className={`text-4xl font-bold ${weightedOverallScore >= 75 ? 'text-green-600' : weightedOverallScore >= 50 ? 'text-yellow-600' : 'text-red-600'}`}>
                {weightedOverallScore.toFixed(1)}%
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">
                Soft Skills (40%) + Process (30%) + Engagement (20%) + Forms (10%)
              </p>
            </div>
          </div>
          <Progress value={weightedOverallScore} className="h-2" />
        </CardContent>
      </Card>

      {/* Monthly Quality Average */}
      {agentId && (
        <Card className="border-primary/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Monthly Quality Score{agentName ? ` — ${agentName}` : ''}
                </p>
                {isQualityLoading ? (
                  <p className="text-2xl font-bold text-muted-foreground">Loading...</p>
                ) : totalCalls > 0 ? (
                  <p className={`text-3xl font-bold ${averageScore >= 75 ? 'text-green-600' : averageScore >= 50 ? 'text-yellow-600' : 'text-red-600'}`}>
                    {averageScore.toFixed(1)}%
                  </p>
                ) : (
                  <p className="text-2xl font-bold text-muted-foreground">N/A</p>
                )}
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">
                  Based on <span className="font-semibold">{totalCalls}</span> monitored call{totalCalls !== 1 ? 's' : ''} this month
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  Formula: Sum of scores / Total calls
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Auto-fill Button */}
      {analysis && (
        <Button
          onClick={handleAutoFill}
          disabled={isAutoFilling}
          variant="outline"
          className="w-full"
        >
          {isAutoFilling ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Auto-filling...
            </>
          ) : (
            <>
              <Wand2 className="h-4 w-4 mr-2" />
              Auto-fill from AI Analysis
            </>
          )}
        </Button>
      )}

      {/* Scorecard Categories */}
      <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4" />
          51Talk Quality Scorecard
        </CardTitle>
      </CardHeader>
        <CardContent className="space-y-4">
          {['soft_skills', 'process_compliance', 'customer_engagement', 'forms_audit'].map((category) => {
            const categoryWeights: Record<string, number> = {
              soft_skills: 40,
              process_compliance: 30,
              customer_engagement: 20,
              forms_audit: 10,
            };
            return (
              groupedAttributes[category] && (
                <ScorecardCategory
                  key={category}
                  category={category}
                  categoryWeight={categoryWeights[category] || 25}
                  attributes={groupedAttributes[category]}
                  scorecardData={scorecardData}
                  onItemChange={handleItemChange}
                />
              )
            );
          })}
        </CardContent>
      </Card>

      {/* Generate AI Coaching Report Button */}
      {onGenerateCoachingReport && (
        <Button
          onClick={handleGenerateCoachingReport}
          disabled={isGeneratingReport || Object.keys(scorecardData).length === 0}
          size="lg"
          className="w-full"
        >
          {isGeneratingReport ? (
            <>
              <Loader2 className="h-5 w-5 mr-2 animate-spin" />
              Generating AI Coaching Report...
            </>
          ) : (
            <>
              <Wand2 className="h-5 w-5 mr-2" />
              Generate AI Coaching Report
            </>
          )}
        </Button>
      )}
    </div>
  );
}
