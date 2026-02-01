import { TrendingUp, TrendingDown, Award, AlertCircle, Lightbulb } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ToneAnalysisCard } from './ToneAnalysisCard';
import { RootCauseCard } from './RootCauseCard';
import { WeightedScoreDisplay } from './WeightedScoreDisplay';

interface Strength {
  category: string;
  observation: string;
  quote?: string;
}

interface Improvement {
  category: string;
  issue: string;
  recommendation: string;
}

interface AnalysisData {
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
  category_scores?: {
    soft_skills?: { score: number; weight: number; weighted_contribution: number };
    process_compliance?: { score: number; weight: number; weighted_contribution: number };
    forms_audit?: { score: number; weight: number; weighted_contribution: number };
    customer_engagement?: { score: number; weight: number; weighted_contribution: number };
  };
  // Legacy CARE scores for backwards compatibility
  care_scores?: {
    compassion: { score: number; notes: string };
    accountability: { score: number; notes: string };
    resolution: { score: number; notes: string };
    empathy: { score: number; notes: string };
  };
  strengths: Strength[];
  improvements: Improvement[];
  coaching_recommendations: string[];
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
          <p className="text-sm text-muted-foreground mt-4">Analyzing transcript with 51Talk Quality Agent...</p>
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

  const categoryLabels: Record<string, string> = {
    soft_skills: 'Soft Skills',
    process_compliance: 'Process Compliance',
    forms_audit: 'Forms Audit',
    customer_engagement: 'Customer Engagement',
    // Legacy labels
    compassion: 'Compassion',
    accountability: 'Accountability',
    resolution: 'Resolution',
    empathy: 'Empathy',
  };

  // Determine score to display (weighted or legacy)
  const displayScore = analysis.weighted_total_score || analysis.overall_score || 0;

  return (
    <ScrollArea className="h-[600px]">
      <div className="space-y-4 pr-4">
        {/* Overall Score Summary */}
        <Card className="bg-gradient-to-r from-primary/10 to-primary/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  {analysis.weighted_total_score ? 'Weighted Quality Score' : 'Overall Quality Score'}
                </p>
                <p className={`text-4xl font-bold ${getScoreColor(displayScore)}`}>
                  {displayScore.toFixed(1)}%
                </p>
              </div>
              <Award className={`h-12 w-12 ${getScoreColor(displayScore)}`} />
            </div>
            <p className="text-sm text-muted-foreground mt-2">{analysis.summary}</p>
          </CardContent>
        </Card>

        {/* Weighted Score Breakdown (if available) */}
        {analysis.category_scores && (
          <WeightedScoreDisplay 
            categoryScores={analysis.category_scores}
            weightedTotalScore={analysis.weighted_total_score}
          />
        )}

        {/* Tone Analysis */}
        {(analysis.customer_tone_analysis || analysis.agent_tone_analysis) && (
          <ToneAnalysisCard 
            customerTone={analysis.customer_tone_analysis}
            agentTone={analysis.agent_tone_analysis}
          />
        )}

        {/* Root Cause & Customer Feedback */}
        {(analysis.root_cause || analysis.customer_feedback_analysis) && (
          <RootCauseCard 
            rootCause={analysis.root_cause}
            customerFeedback={analysis.customer_feedback_analysis}
          />
        )}

        {/* Strengths */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-green-600" />
              Strengths Identified
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {analysis.strengths?.map((strength, idx) => (
                <div key={idx} className="border-l-2 border-green-500 pl-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline" className="text-xs capitalize">
                      {categoryLabels[strength.category] || strength.category}
                    </Badge>
                  </div>
                  <p className="text-sm">{strength.observation}</p>
                  {strength.quote && (
                    <p className="text-xs text-muted-foreground italic mt-1">"{strength.quote}"</p>
                  )}
                </div>
              ))}
              {(!analysis.strengths || analysis.strengths.length === 0) && (
                <p className="text-sm text-muted-foreground">No specific strengths identified</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Areas for Improvement */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-orange-600" />
              Areas for Improvement
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {analysis.improvements?.map((item, idx) => (
                <div key={idx} className="border-l-2 border-orange-500 pl-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline" className="text-xs capitalize">
                      {categoryLabels[item.category] || item.category}
                    </Badge>
                  </div>
                  <p className="text-sm font-medium">{item.issue}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    <AlertCircle className="h-3 w-3 inline mr-1" />
                    {item.recommendation}
                  </p>
                </div>
              ))}
              {(!analysis.improvements || analysis.improvements.length === 0) && (
                <p className="text-sm text-muted-foreground">No specific improvements identified</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Coaching Recommendations */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-yellow-600" />
              Coaching Recommendations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {analysis.coaching_recommendations?.map((rec, idx) => (
                <li key={idx} className="text-sm flex items-start gap-2">
                  <span className="text-primary font-bold">{idx + 1}.</span>
                  {rec}
                </li>
              ))}
              {(!analysis.coaching_recommendations || analysis.coaching_recommendations.length === 0) && (
                <p className="text-sm text-muted-foreground">No coaching recommendations generated</p>
              )}
            </ul>
          </CardContent>
        </Card>
      </div>
    </ScrollArea>
  );
}
