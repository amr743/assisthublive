import { Award, Calculator } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';

interface CategoryScore {
  score: number;
  weight: number;
  weighted_contribution: number;
}

interface WeightedScoreDisplayProps {
  categoryScores?: {
    soft_skills?: CategoryScore;
    process_compliance?: CategoryScore;
    forms_audit?: CategoryScore;
    customer_engagement?: CategoryScore;
  };
  weightedTotalScore?: number;
}

export function WeightedScoreDisplay({ categoryScores, weightedTotalScore }: WeightedScoreDisplayProps) {
  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getProgressBarColor = (score: number) => {
    if (score >= 80) return 'bg-green-500';
    if (score >= 60) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const categoryLabels: Record<string, string> = {
    soft_skills: 'Soft Skills',
    process_compliance: 'Process Compliance',
    customer_engagement: 'Customer Engagement Growth',
    forms_audit: 'Forms Audit',
  };

  const categories = [
    { key: 'soft_skills', data: categoryScores?.soft_skills },
    { key: 'process_compliance', data: categoryScores?.process_compliance },
    { key: 'customer_engagement', data: categoryScores?.customer_engagement },
    { key: 'forms_audit', data: categoryScores?.forms_audit },
  ];

  const totalWeightedContribution = categories.reduce(
    (sum, cat) => sum + (cat.data?.weighted_contribution || 0),
    0
  );

  return (
    <Card className="bg-gradient-to-r from-primary/10 to-primary/5">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Calculator className="h-4 w-4" />
          Weighted Score Breakdown
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Category breakdown */}
        <div className="space-y-3">
          {categories.map(({ key, data }) => (
            <div key={key} className="space-y-1">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{categoryLabels[key]}</span>
                  <span className="text-xs text-muted-foreground">({data?.weight || 0}%)</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-sm ${getScoreColor(data?.score || 0)}`}>
                    {data?.score || 0}%
                  </span>
                  <span className="text-sm font-medium text-primary">
                    +{(data?.weighted_contribution || 0).toFixed(1)}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Progress 
                  value={data?.score || 0} 
                  className={`h-2 flex-1 ${getProgressBarColor(data?.score || 0)}`} 
                />
              </div>
            </div>
          ))}
        </div>

        {/* Total Score */}
        <div className="pt-3 border-t">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className={`h-6 w-6 ${getScoreColor(weightedTotalScore || totalWeightedContribution)}`} />
              <span className="text-lg font-semibold">Weighted Total Score</span>
            </div>
            <span className={`text-3xl font-bold ${getScoreColor(weightedTotalScore || totalWeightedContribution)}`}>
              {(weightedTotalScore || totalWeightedContribution).toFixed(1)}%
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Calculated as: (Soft Skills × 40%) + (Process Compliance × 30%) + (Customer Engagement Growth × 20%) + (Forms Audit × 10%)
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
