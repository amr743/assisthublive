import { Award } from 'lucide-react';
import { TextToSpeechButton } from '@/components/shared/TextToSpeechButton';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CARESequenceDisplay } from './CARESequenceDisplay';
import { SLAComplianceCard } from './SLAComplianceCard';
import { RuleEvaluationsList } from './RuleEvaluationsList';
import { NLPSignalsPanel } from './NLPSignalsPanel';
import { CoachingAutoFlags } from './CoachingAutoFlags';
import { SoftSkillsRulesDisplay } from './SoftSkillsRulesDisplay';
import { SentimentTonePanel } from './report/SentimentTonePanel';
import { EvidencePanel } from './report/EvidencePanel';
import { StrengthsImprovementsSection } from './report/StrengthsImprovementsSection';

export interface AnalysisData {
  summary: string;
  overall_score?: number;
  weighted_total_score?: number;
  customer_tone_analysis?: {
    overall_sentiment: string;
    emotions_detected: string[];
    frustration_level: number;
    satisfaction_indicators: string;
  };
  agent_tone_analysis?: {
    professionalism: number;
    empathy_level: number;
    confidence: number;
    warmth: number;
    notes: string;
  };
  root_cause?: {
    primary_issue: string;
    category: string;
    contributing_factors: string[];
  };
  customer_feedback_analysis?: {
    explicit_feedback: string[];
    implicit_feedback: string[];
    overall_satisfaction: string;
  };
  care_sequence_analysis?: {
    sequence_followed: boolean;
    sequence_detected: string[];
    sequence_breaks: string[];
    solution_before_care: boolean;
    score_impact: number;
  };
  soft_skills_rules?: Record<string, any>;
  common_concern_handling?: {
    concern_detected: boolean;
    concern_type: string | null;
    concern_name: string | null;
    required_actions: string[];
    completed_actions: string[];
    missed_actions: string[];
    score_impact: Record<string, number>;
  };
  sla_compliance?: {
    flags: Array<{
      rule_code: string;
      status: 'compliant' | 'breach' | 'not_applicable';
      breach_type: 'hard' | 'soft' | null;
      time_delta: number | null;
      penalty: number;
    }>;
    total_penalty: number;
    process_compliance_capped: boolean;
  };
  nlp_signals_detected?: {
    empathy?: string[];
    ownership?: string[];
    discovery?: string[];
    reassurance?: string[];
    verified_info?: string[];
    willingness?: string[];
  };
  coaching_auto_flags?: {
    low_empathy_signals: boolean;
    below_3_discovery_questions: boolean;
    care_sequence_violation: boolean;
    missing_ownership: boolean;
    sla_breach_detected: boolean;
    flags_summary: string[];
  };
  rule_evaluations?: Array<{
    rule_code: string;
    rule_name: string;
    rule_type: 'soft_skill' | 'common_concern' | 'sla';
    passed: boolean;
    points_awarded: number;
    points_deducted: number;
    evidence: string;
  }>;
  category_scores?: {
    soft_skills?: { score: number; weight: number; weighted_contribution: number; evidence_points?: string[] };
    process_compliance?: { score: number; weight: number; weighted_contribution: number; evidence_points?: string[] };
    forms_audit?: { score: number; weight: number; weighted_contribution: number; evidence_points?: string[] };
    customer_engagement?: { score: number; weight: number; weighted_contribution: number; evidence_points?: string[] };
  };
  care_scores?: {
    compassion: { score: number; notes: string };
    accountability: { score: number; notes: string };
    resolution: { score: number; notes: string };
    empathy: { score: number; notes: string };
  };
  strengths: Array<{ category: string; observation: string; quote?: string }>;
  improvements: Array<{ category: string; issue: string; recommendation: string }>;
  coaching_recommendations: string[] | Array<{ priority: string; topic: string; recommendation: string }>;
}

interface AIAnalysisReportProps {
  analysis: AnalysisData | null;
  isLoading?: boolean;
}

export function AIAnalysisReport({ analysis, isLoading }: AIAnalysisReportProps) {
  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-muted rounded w-3/4 mx-auto" />
            <div className="h-4 bg-muted rounded w-1/2 mx-auto" />
            <div className="h-20 bg-muted rounded" />
          </div>
          <p className="text-sm text-muted-foreground mt-4">Analyzing with 51Talk Quality Analyst v2.2...</p>
        </CardContent>
      </Card>
    );
  }

  if (!analysis) {
    return (
      <Card className="border-dashed">
        <CardContent className="p-6 text-center">
          <Award className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground">
            No analysis available. Click "Analyze" after transcription to generate report.
          </p>
        </CardContent>
      </Card>
    );
  }

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const displayScore = analysis.weighted_total_score || analysis.overall_score || 0;

  return (
    <ScrollArea className="h-[700px]">
      <div className="space-y-4 pr-4">
        {/* Overall Score Header */}
        <Card className="bg-gradient-to-r from-primary/10 to-primary/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  {analysis.weighted_total_score ? 'Weighted Quality Score (v2.2)' : 'Overall Quality Score'}
                </p>
                <p className={`text-4xl font-bold ${getScoreColor(displayScore)}`}>
                  {displayScore.toFixed(1)}%
                </p>
              </div>
              <div className="flex flex-col items-center gap-2">
                <Award className={`h-12 w-12 ${getScoreColor(displayScore)}`} />
                <TextToSpeechButton text={analysis.summary || ''} size="sm" />
              </div>
            </div>
            <p className="text-sm text-muted-foreground mt-2">{analysis.summary}</p>
          </CardContent>
        </Card>

        {/* Coaching Auto-Flags Banner */}
        {analysis.coaching_auto_flags && (
          <CoachingAutoFlags flags={analysis.coaching_auto_flags} />
        )}

        {/* ====== TWO-PANEL LAYOUT: Sentiment & Tone | AI Conclusion Evidence ====== */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <SentimentTonePanel
            customerTone={analysis.customer_tone_analysis}
            agentTone={analysis.agent_tone_analysis}
            rootCause={analysis.root_cause}
          />
          <EvidencePanel categoryScores={analysis.category_scores} />
        </div>

        {/* CARE Sequence Analysis */}
        {analysis.care_sequence_analysis && (
          <CARESequenceDisplay analysis={analysis.care_sequence_analysis} />
        )}

        {/* Soft Skills Rules */}
        {analysis.soft_skills_rules && Object.keys(analysis.soft_skills_rules).length > 0 && (
          <SoftSkillsRulesDisplay rules={analysis.soft_skills_rules} />
        )}

        {/* SLA Compliance */}
        {analysis.sla_compliance && analysis.sla_compliance.flags.length > 0 && (
          <SLAComplianceCard compliance={analysis.sla_compliance} />
        )}

        {/* NLP Signals */}
        {analysis.nlp_signals_detected && (
          <NLPSignalsPanel signals={analysis.nlp_signals_detected} />
        )}

        {/* Rule Evaluations */}
        {analysis.rule_evaluations && analysis.rule_evaluations.length > 0 && (
          <RuleEvaluationsList evaluations={analysis.rule_evaluations} />
        )}

        {/* Strengths, Improvements, Coaching Recommendations */}
        <StrengthsImprovementsSection
          strengths={analysis.strengths}
          improvements={analysis.improvements}
          coachingRecommendations={analysis.coaching_recommendations}
        />
      </div>
    </ScrollArea>
  );
}
