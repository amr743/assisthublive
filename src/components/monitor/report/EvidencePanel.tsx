import { FileCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

interface CategoryScore {
  score: number;
  weight: number;
  weighted_contribution: number;
  evidence_points?: string[];
}

interface EvidencePanelProps {
  categoryScores?: {
    soft_skills?: CategoryScore;
    process_compliance?: CategoryScore;
    forms_audit?: CategoryScore;
    customer_engagement?: CategoryScore;
  };
}

const CATEGORY_CONFIG: { key: string; label: string }[] = [
  { key: 'soft_skills', label: 'SOFT SKILLS' },
  { key: 'process_compliance', label: 'PROCESS COMPLIANCE' },
  { key: 'forms_audit', label: 'FORMS AUDIT' },
  { key: 'customer_engagement', label: 'SALES & SELF-HELP' },
];

function getScoreColor(score: number) {
  if (score >= 80) return 'text-green-600';
  if (score >= 60) return 'text-yellow-600';
  return 'text-red-600';
}

function getScoreBg(score: number) {
  if (score >= 80) return 'bg-green-500/10 border-green-500/20';
  if (score >= 60) return 'bg-yellow-500/10 border-yellow-500/20';
  return 'bg-red-500/10 border-red-500/20';
}

export function EvidencePanel({ categoryScores }: EvidencePanelProps) {
  if (!categoryScores) return null;

  const weights = CATEGORY_CONFIG
    .map(c => (categoryScores as any)?.[c.key]?.weight || 0)
    .join('/');

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-bold uppercase tracking-wider flex items-center gap-2">
            <FileCheck className="h-4 w-4" />
            AI Conclusion Evidence
          </CardTitle>
          <Badge variant="outline" className="text-xs font-mono">
            Weights: {weights}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {CATEGORY_CONFIG.map(({ key, label }) => {
          const cat = (categoryScores as any)?.[key] as CategoryScore | undefined;
          if (!cat) return null;

          const contribution = cat.weighted_contribution ?? Math.round(cat.score * cat.weight / 100);

          return (
            <div key={key} className={`rounded-lg border p-3 ${getScoreBg(cat.score)}`}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-foreground">
                  {label}
                </span>
                <span className={`text-lg font-bold ${getScoreColor(cat.score)}`}>
                  {contribution}%
                </span>
              </div>
              {cat.evidence_points && cat.evidence_points.length > 0 ? (
                <ul className="space-y-1">
                  {cat.evidence_points.map((point, idx) => (
                    <li key={idx} className="text-xs text-muted-foreground flex items-start gap-1.5">
                      <span className="mt-1 h-1 w-1 rounded-full bg-foreground/40 shrink-0" />
                      {point}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground italic">
                  Score: {cat.score}% (weight {cat.weight}%)
                </p>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
