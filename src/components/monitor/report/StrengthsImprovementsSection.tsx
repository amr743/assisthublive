import { TrendingUp, TrendingDown, AlertCircle, Lightbulb } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const categoryLabels: Record<string, string> = {
  soft_skills: 'Soft Skills',
  process_compliance: 'Process Compliance',
  forms_audit: 'Forms Audit',
  customer_engagement: 'Sales & Self-Help',
  compassion: 'Compassion',
  accountability: 'Accountability',
  resolution: 'Resolution',
  empathy: 'Empathy',
};

interface Props {
  strengths?: Array<{ category: string; observation: string; quote?: string }>;
  improvements?: Array<{ category: string; issue: string; recommendation: string }>;
  coachingRecommendations?: string[] | Array<{ priority: string; topic: string; recommendation: string }>;
}

export function StrengthsImprovementsSection({ strengths, improvements, coachingRecommendations }: Props) {
  return (
    <>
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
            {strengths?.map((s, idx) => (
              <div key={idx} className="border-l-2 border-green-500 pl-3">
                <Badge variant="outline" className="text-xs capitalize mb-1">
                  {categoryLabels[s.category] || s.category}
                </Badge>
                <p className="text-sm">{s.observation}</p>
                {s.quote && <p className="text-xs text-muted-foreground italic mt-1">"{s.quote}"</p>}
              </div>
            ))}
            {(!strengths || strengths.length === 0) && (
              <p className="text-sm text-muted-foreground">No specific strengths identified</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Improvements */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <TrendingDown className="h-4 w-4 text-orange-600" />
            Areas for Improvement
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {improvements?.map((item, idx) => (
              <div key={idx} className="border-l-2 border-orange-500 pl-3">
                <Badge variant="outline" className="text-xs capitalize mb-1">
                  {categoryLabels[item.category] || item.category}
                </Badge>
                <p className="text-sm font-medium">{item.issue}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  <AlertCircle className="h-3 w-3 inline mr-1" />
                  {item.recommendation}
                </p>
              </div>
            ))}
            {(!improvements || improvements.length === 0) && (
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
            {coachingRecommendations?.map((rec, idx) => {
              const isObj = typeof rec === 'object';
              const priority = isObj ? (rec as any).priority : null;
              const topic = isObj ? (rec as any).topic : null;
              const text = isObj ? (rec as any).recommendation : rec;

              return (
                <li key={idx} className="text-sm flex items-start gap-2">
                  <span className="text-primary font-bold">{idx + 1}.</span>
                  <div className="flex-1">
                    {priority && (
                      <Badge variant="outline" className={`text-xs mr-2 ${
                        priority === 'high' ? 'text-red-600 border-red-500/30' :
                        priority === 'medium' ? 'text-yellow-600 border-yellow-500/30' :
                        'text-green-600 border-green-500/30'
                      }`}>
                        {priority}
                      </Badge>
                    )}
                    {topic && <span className="font-medium">{topic}: </span>}
                    {text}
                  </div>
                </li>
              );
            })}
            {(!coachingRecommendations || coachingRecommendations.length === 0) && (
              <p className="text-sm text-muted-foreground">No coaching recommendations generated</p>
            )}
          </ul>
        </CardContent>
      </Card>
    </>
  );
}
