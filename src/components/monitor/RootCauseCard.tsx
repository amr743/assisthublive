import { Search, Tag, AlertCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface RootCauseAnalysis {
  primary_issue: string;
  category: string;
  contributing_factors: string[];
}

interface CustomerFeedbackAnalysis {
  explicit_feedback: string[];
  implicit_feedback: string[];
  overall_satisfaction: string;
}

interface RootCauseCardProps {
  rootCause?: RootCauseAnalysis;
  customerFeedback?: CustomerFeedbackAnalysis;
}

export function RootCauseCard({ rootCause, customerFeedback }: RootCauseCardProps) {
  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      technical: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
      billing: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
      service: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
      scheduling: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
      other: 'bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-300',
    };
    return colors[category?.toLowerCase()] || colors.other;
  };

  const getSatisfactionColor = (satisfaction: string) => {
    switch (satisfaction?.toLowerCase()) {
      case 'satisfied':
        return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300';
      case 'dissatisfied':
        return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300';
      default:
        return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300';
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Root Cause Analysis */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Search className="h-4 w-4 text-primary" />
            Root Cause Analysis
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {rootCause ? (
            <>
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Tag className="h-3 w-3 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Category</span>
                  <Badge className={getCategoryColor(rootCause.category)}>
                    {rootCause.category}
                  </Badge>
                </div>
              </div>

              <div>
                <span className="text-sm text-muted-foreground block mb-1">Primary Issue</span>
                <p className="text-sm font-medium border-l-2 border-primary pl-3">
                  {rootCause.primary_issue}
                </p>
              </div>

              {rootCause.contributing_factors?.length > 0 && (
                <div>
                  <span className="text-sm text-muted-foreground block mb-2">Contributing Factors</span>
                  <div className="space-y-1">
                    {rootCause.contributing_factors.map((factor, idx) => (
                      <div key={idx} className="flex items-start gap-2">
                        <AlertCircle className="h-3 w-3 text-muted-foreground mt-1" />
                        <span className="text-sm">{factor}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No root cause analysis available</p>
          )}
        </CardContent>
      </Card>

      {/* Customer Feedback Analysis */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Tag className="h-4 w-4 text-primary" />
            Customer Feedback Analysis
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {customerFeedback ? (
            <>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Overall Satisfaction</span>
                <Badge className={getSatisfactionColor(customerFeedback.overall_satisfaction)}>
                  {customerFeedback.overall_satisfaction}
                </Badge>
              </div>

              {customerFeedback.explicit_feedback?.length > 0 && (
                <div>
                  <span className="text-sm text-muted-foreground block mb-2">Explicit Feedback</span>
                  <div className="space-y-1">
                    {customerFeedback.explicit_feedback.map((feedback, idx) => (
                      <p key={idx} className="text-sm italic border-l-2 border-green-500 pl-3">
                        "{feedback}"
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {customerFeedback.implicit_feedback?.length > 0 && (
                <div>
                  <span className="text-sm text-muted-foreground block mb-2">Implicit Signals</span>
                  <div className="space-y-1">
                    {customerFeedback.implicit_feedback.map((feedback, idx) => (
                      <p key={idx} className="text-sm border-l-2 border-yellow-500 pl-3">
                        {feedback}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No customer feedback analysis available</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
