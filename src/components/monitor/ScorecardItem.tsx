import { Check, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface ScorecardItemProps {
  attributeId: string;
  attributeName: string;
  description?: string;
  passed: boolean | null;
  notes: string;
  onPassedChange: (passed: boolean | null) => void;
  onNotesChange: (notes: string) => void;
}

export function ScorecardItem({
  attributeName,
  description,
  passed,
  notes,
  onPassedChange,
  onNotesChange,
}: ScorecardItemProps) {
  return (
    <div className="flex items-center gap-3 py-2 border-b last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{attributeName}</p>
        {description && (
          <p className="text-xs text-muted-foreground truncate">{description}</p>
        )}
      </div>
      
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant={passed === true ? 'default' : 'outline'}
          className={`h-8 w-16 ${passed === true ? 'bg-green-600 hover:bg-green-700' : ''}`}
          onClick={() => onPassedChange(passed === true ? null : true)}
        >
          <Check className="h-4 w-4 mr-1" />
          Yes
        </Button>
        <Button
          size="sm"
          variant={passed === false ? 'default' : 'outline'}
          className={`h-8 w-16 ${passed === false ? 'bg-red-600 hover:bg-red-700' : ''}`}
          onClick={() => onPassedChange(passed === false ? null : false)}
        >
          <X className="h-4 w-4 mr-1" />
          No
        </Button>
      </div>
      
      <Input
        placeholder="Notes..."
        value={notes}
        onChange={(e) => onNotesChange(e.target.value)}
        className="w-40 h-8 text-xs"
      />
    </div>
  );
}
