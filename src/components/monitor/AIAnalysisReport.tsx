import { TrendingUp, TrendingDown, Award, AlertCircle, Lightbulb } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';

interface CAREScore {
  score: number;
  notes: string;
}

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
  overall_score: number;
  care_scores: {
    compassion: CAREScore;
    accountability: CAREScore;
    resolution: CAREScore;
    empathy: CAREScore;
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
          <p className="text-sm text-muted-foreground mt-4">Analyzing transcript...</p>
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

  const getProgressColor = (score: number) => {
    if (score >= 80) return 'bg-green-500';
    if (score >= 60) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const categoryLabels: Record<string, string> = {
    compassion: 'Compassion',
    accountability: 'Accountability',
    resolution: 'Resolution',
    empathy: 'Empathy',
  };

  return (
    <ScrollArea className="h-[500px]">
      <div className="space-y-4 pr-4">
        {/* Overall Score */}
        <Card className="bg-gradient-to-r from-primary/10 to-primary/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Overall Quality Score</p>
                <p className={`text-4xl font-bold ${getScoreColor(analysis.overall_score)}`}>
                  {analysis.overall_score}%
                </p>
              </div>
              <Award className={`h-12 w-12 ${getScoreColor(analysis.overall_score)}`} />
            </div>
            <p className="text-sm text-muted-foreground mt-2">{analysis.summary}</p>
          </CardContent>
        </Card>

        {/* CARE Scores */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">CARE Framework Scores</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {Object.entries(analysis.care_scores).map(([key, data]) => (
              <div key={key} className="space-y-1">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium capitalize">{categoryLabels[key]}</span>
                  <span className={`text-sm font-bold ${getScoreColor(data.score)}`}>
                    {data.score}%
                  </span>
                </div>
                <Progress value={data.score} className={`h-2 ${getProgressColor(data.score)}`} />
                <p className="text-xs text-muted-foreground">{data.notes}</p>
              </div>
            ))}
          </CardContent>
        </Card>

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
              {analysis.strengths.map((strength, idx) => (
                <div key={idx} className="border-l-2 border-green-500 pl-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline" className="text-xs capitalize">
                      {strength.category}
                    </Badge>
                  </div>
                  <p className="text-sm">{strength.observation}</p>
                  {strength.quote && (
                    <p className="text-xs text-muted-foreground italic mt-1">"{strength.quote}"</p>
                  )}
                </div>
              ))}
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
              {analysis.improvements.map((item, idx) => (
                <div key={idx} className="border-l-2 border-orange-500 pl-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline" className="text-xs capitalize">
                      {item.category}
                    </Badge>
                  </div>
                  <p className="text-sm font-medium">{item.issue}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    <AlertCircle className="h-3 w-3 inline mr-1" />
                    {item.recommendation}
                  </p>
                </div>
              ))}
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
              {analysis.coaching_recommendations.map((rec, idx) => (
                <li key={idx} className="text-sm flex items-start gap-2">
                  <span className="text-primary font-bold">{idx + 1}.</span>
                  {rec}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </ScrollArea>
  );
}
