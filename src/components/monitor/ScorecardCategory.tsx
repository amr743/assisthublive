import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Badge } from '@/components/ui/badge';
import { ScorecardItem } from './ScorecardItem';

interface Attribute {
  id: string;
  attribute_name: string;
  description: string | null;
  weight?: number;
}

interface ScorecardItemData {
  passed: boolean | null;
  notes: string;
}

interface ScorecardCategoryProps {
  category: string;
  categoryWeight: number;
  attributes: Attribute[];
  scorecardData: Record<string, ScorecardItemData>;
  onItemChange: (attributeId: string, data: ScorecardItemData) => void;
}

export function ScorecardCategory({
  category,
  categoryWeight,
  attributes,
  scorecardData,
  onItemChange,
}: ScorecardCategoryProps) {
  const [isOpen, setIsOpen] = useState(true);

  const categoryLabels: Record<string, string> = {
    // New 51Talk categories
    soft_skills: 'Soft Skills',
    process_compliance: 'Process Compliance',
    forms_audit: 'Forms Audit',
    customer_engagement: 'Customer Engagement',
    // Legacy CARE categories (for backwards compatibility)
    compassion: 'Compassion',
    accountability: 'Accountability',
    resolution: 'Resolution',
    empathy: 'Empathy',
  };

  const categoryColors: Record<string, string> = {
    // New 51Talk categories
    soft_skills: 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300',
    process_compliance: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    forms_audit: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
    customer_engagement: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
    // Legacy CARE categories
    compassion: 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300',
    accountability: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    resolution: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
    empathy: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
  };

  // Calculate category score
  const evaluated = attributes.filter((a) => scorecardData[a.id]?.passed !== null);
  const passed = evaluated.filter((a) => scorecardData[a.id]?.passed === true);
  const score = evaluated.length > 0 ? Math.round((passed.length / evaluated.length) * 100) : null;
  const weightedContribution = score !== null ? (score * categoryWeight) / 100 : null;

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger className="w-full">
        <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg hover:bg-muted transition-colors">
          <div className="flex items-center gap-2">
            {isOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
            <Badge className={categoryColors[category]}>
              {categoryLabels[category] || category}
            </Badge>
            <span className="text-xs text-muted-foreground font-medium">
              ({categoryWeight}% weight)
            </span>
          </div>
          <div className="flex items-center gap-3">
            {score !== null && (
              <>
                <span className={`text-sm font-medium ${score >= 75 ? 'text-green-600' : score >= 50 ? 'text-yellow-600' : 'text-red-600'}`}>
                  {score}%
                </span>
                <span className="text-xs text-primary font-medium">
                  +{weightedContribution?.toFixed(1)}
                </span>
              </>
            )}
            <span className="text-xs text-muted-foreground">
              {passed.length}/{attributes.length}
            </span>
          </div>
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="pl-6 pr-2 py-2 space-y-1">
          {attributes.map((attr) => (
            <ScorecardItem
              key={attr.id}
              attributeId={attr.id}
              attributeName={attr.attribute_name}
              description={attr.description || undefined}
              passed={scorecardData[attr.id]?.passed ?? null}
              notes={scorecardData[attr.id]?.notes ?? ''}
              onPassedChange={(passed) =>
                onItemChange(attr.id, {
                  ...scorecardData[attr.id],
                  passed,
                  notes: scorecardData[attr.id]?.notes ?? '',
                })
              }
              onNotesChange={(notes) =>
                onItemChange(attr.id, {
                  ...scorecardData[attr.id],
                  passed: scorecardData[attr.id]?.passed ?? null,
                  notes,
                })
              }
            />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
