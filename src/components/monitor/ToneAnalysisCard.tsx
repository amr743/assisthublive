import { User, Headphones, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

interface CustomerToneAnalysis {
  overall_sentiment: string;
  emotions_detected: string[];
  frustration_level: number;
  satisfaction_indicators: string;
}

interface AgentToneAnalysis {
  professionalism: number;
  empathy_level: number;
  confidence: number;
  warmth: number;
  notes: string;
}

interface ToneAnalysisCardProps {
  customerTone?: CustomerToneAnalysis;
  agentTone?: AgentToneAnalysis;
}

export function ToneAnalysisCard({ customerTone, agentTone }: ToneAnalysisCardProps) {
  const getSentimentIcon = (sentiment: string) => {
    switch (sentiment?.toLowerCase()) {
      case 'positive':
        return <TrendingUp className="h-4 w-4 text-green-500" />;
      case 'negative':
        return <TrendingDown className="h-4 w-4 text-red-500" />;
      default:
        return <Minus className="h-4 w-4 text-yellow-500" />;
    }
  };

  const getSentimentColor = (sentiment: string) => {
    switch (sentiment?.toLowerCase()) {
      case 'positive':
        return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300';
      case 'negative':
        return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300';
      default:
        return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300';
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getFrustrationColor = (level: number) => {
    if (level <= 3) return 'bg-green-500';
    if (level <= 6) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Customer Tone Analysis */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <User className="h-4 w-4 text-primary" />
            Customer Tone Analysis
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {customerTone ? (
            <>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Overall Sentiment</span>
                <Badge className={getSentimentColor(customerTone.overall_sentiment)}>
                  {getSentimentIcon(customerTone.overall_sentiment)}
                  <span className="ml-1 capitalize">{customerTone.overall_sentiment}</span>
                </Badge>
              </div>

              <div>
                <div className="flex justify-between items-center mb-1">
                  <span className="text-sm text-muted-foreground">Frustration Level</span>
                  <span className="text-sm font-medium">{customerTone.frustration_level}/10</span>
                </div>
                <Progress 
                  value={customerTone.frustration_level * 10} 
                  className={`h-2 ${getFrustrationColor(customerTone.frustration_level)}`} 
                />
              </div>

              <div>
                <span className="text-sm text-muted-foreground block mb-2">Emotions Detected</span>
                <div className="flex flex-wrap gap-1">
                  {customerTone.emotions_detected?.map((emotion, idx) => (
                    <Badge key={idx} variant="outline" className="text-xs capitalize">
                      {emotion}
                    </Badge>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-sm text-muted-foreground block mb-1">Satisfaction Indicators</span>
                <p className="text-sm">{customerTone.satisfaction_indicators}</p>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No customer tone analysis available</p>
          )}
        </CardContent>
      </Card>

      {/* Agent Tone Analysis */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Headphones className="h-4 w-4 text-primary" />
            Agent Tone Analysis
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {agentTone ? (
            <>
              <div className="space-y-3">
                {[
                  { label: 'Professionalism', value: agentTone.professionalism },
                  { label: 'Empathy Level', value: agentTone.empathy_level },
                  { label: 'Confidence', value: agentTone.confidence },
                  { label: 'Warmth', value: agentTone.warmth },
                ].map((metric) => (
                  <div key={metric.label}>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm text-muted-foreground">{metric.label}</span>
                      <span className={`text-sm font-medium ${getScoreColor(metric.value)}`}>
                        {metric.value}%
                      </span>
                    </div>
                    <Progress value={metric.value} className="h-2" />
                  </div>
                ))}
              </div>

              <div>
                <span className="text-sm text-muted-foreground block mb-1">Notes</span>
                <p className="text-sm">{agentTone.notes}</p>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">No agent tone analysis available</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
