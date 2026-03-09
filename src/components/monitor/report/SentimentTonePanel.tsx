import { MessageSquare, User, Search } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface SentimentTonePanelProps {
  customerTone?: {
    overall_sentiment: string;
    emotions_detected: string[];
    frustration_level: number;
    satisfaction_indicators: string;
  };
  agentTone?: {
    professionalism: number;
    empathy_level: number;
    confidence: number;
    warmth: number;
    notes: string;
  };
  rootCause?: {
    primary_issue: string;
    category: string;
    contributing_factors: string[];
  };
}

export function SentimentTonePanel({ customerTone, agentTone, rootCause }: SentimentTonePanelProps) {
  if (!customerTone && !agentTone && !rootCause) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-bold uppercase tracking-wider">
          Sentiment & Tone Audit
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Customer Tone */}
        {customerTone && (
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-blue-500" />
              <span className="text-sm font-semibold text-foreground">Customer Tone</span>
            </div>
            <p className="text-sm text-muted-foreground pl-6">
              {customerTone.satisfaction_indicators || 
                `${customerTone.overall_sentiment} sentiment. Emotions: ${customerTone.emotions_detected?.join(', ') || 'N/A'}. Frustration: ${customerTone.frustration_level}/10.`}
            </p>
          </div>
        )}

        {/* Agent Tone */}
        {agentTone && (
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-green-500" />
              <span className="text-sm font-semibold text-foreground">Agent Tone</span>
            </div>
            <p className="text-sm text-muted-foreground pl-6">
              {agentTone.notes || 
                `Professionalism: ${agentTone.professionalism}%, Empathy: ${agentTone.empathy_level}%, Confidence: ${agentTone.confidence}%, Warmth: ${agentTone.warmth}%.`}
            </p>
          </div>
        )}

        {/* Root Cause Analysis */}
        {rootCause && (
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Search className="h-4 w-4 text-orange-500" />
              <span className="text-sm font-semibold text-foreground">Root Cause Analysis</span>
            </div>
            <p className="text-sm text-muted-foreground pl-6">
              {rootCause.primary_issue}
            </p>
            {rootCause.contributing_factors && rootCause.contributing_factors.length > 0 && (
              <ul className="text-xs text-muted-foreground pl-6 mt-1 space-y-0.5">
                {rootCause.contributing_factors.map((f, i) => (
                  <li key={i}>• {f}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
