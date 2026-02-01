import { CheckCircle, XCircle, AlertTriangle, FileText } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';

interface CriteriaScore {
  score: number;
  issues: string[];
}

interface RemarkAnalysis {
  extracted_text: string;
  overall_score: number;
  criteria_scores: {
    completeness: CriteriaScore;
    accuracy: CriteriaScore;
    clarity: CriteriaScore;
    action_items: CriteriaScore;
    professional_tone: CriteriaScore;
    grammar_spelling: CriteriaScore;
  };
  summary: string;
  recommendations: string[];
}

interface RemarkAnalysisResultProps {
  analysis: RemarkAnalysis | null;
  isLoading?: boolean;
}

export function RemarkAnalysisResult({ analysis, isLoading }: RemarkAnalysisResultProps) {
  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-muted rounded w-3/4 mx-auto" />
            <div className="h-20 bg-muted rounded" />
          </div>
          <p className="text-sm text-muted-foreground mt-4">Analyzing screenshot...</p>
        </CardContent>
      </Card>
    );
  }

  if (!analysis) {
    return (
      <Card className="border-dashed">
        <CardContent className="p-6 text-center">
          <FileText className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground">
            Upload a screenshot and click "Analyze" to audit the remark.
          </p>
        </CardContent>
      </Card>
    );
  }

  const getScoreIcon = (score: number) => {
    if (score >= 80) return <CheckCircle className="h-4 w-4 text-green-600" />;
    if (score >= 60) return <AlertTriangle className="h-4 w-4 text-yellow-600" />;
    return <XCircle className="h-4 w-4 text-red-600" />;
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const criteriaLabels: Record<string, string> = {
    completeness: 'Completeness',
    accuracy: 'Accuracy',
    clarity: 'Clarity',
    action_items: 'Action Items',
    professional_tone: 'Professional Tone',
    grammar_spelling: 'Grammar & Spelling',
  };

  return (
    <ScrollArea className="h-[500px]">
      <div className="space-y-4 pr-4">
        {/* Overall Score */}
        <Card className="bg-gradient-to-r from-primary/10 to-primary/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium text-muted-foreground">Remark Quality Score</p>
              <p className={`text-3xl font-bold ${getScoreColor(analysis.overall_score)}`}>
                {analysis.overall_score}%
              </p>
            </div>
            <p className="text-sm text-muted-foreground">{analysis.summary}</p>
          </CardContent>
        </Card>

        {/* Extracted Text */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Extracted Text
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="bg-muted/50 rounded-lg p-3">
              <p className="text-sm whitespace-pre-wrap">{analysis.extracted_text}</p>
            </div>
          </CardContent>
        </Card>

        {/* Criteria Scores */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Quality Criteria</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {Object.entries(analysis.criteria_scores).map(([key, data]) => (
              <div key={key} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {getScoreIcon(data.score)}
                    <span className="text-sm font-medium">{criteriaLabels[key]}</span>
                  </div>
                  <span className={`text-sm font-bold ${getScoreColor(data.score)}`}>
                    {data.score}%
                  </span>
                </div>
                <Progress value={data.score} className="h-2" />
                {data.issues.length > 0 && (
                  <div className="space-y-1">
                    {data.issues.map((issue, idx) => (
                      <p key={idx} className="text-xs text-muted-foreground pl-6">
                        • {issue}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Recommendations */}
        {analysis.recommendations.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Recommendations</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {analysis.recommendations.map((rec, idx) => (
                  <li key={idx} className="text-sm flex items-start gap-2">
                    <Badge variant="outline" className="text-xs shrink-0">
                      {idx + 1}
                    </Badge>
                    {rec}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    </ScrollArea>
  );
}
