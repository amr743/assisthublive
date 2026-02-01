import { useState, useEffect } from 'react';
import { ClipboardCheck, Wand2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { ScorecardCategory } from './ScorecardCategory';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

interface Attribute {
  id: string;
  category: string;
  attribute_name: string;
  description: string | null;
  display_order: number;
}

interface ScorecardItemData {
  passed: boolean | null;
  notes: string;
}

interface QualityScorecardTabProps {
  scorecardData: Record<string, ScorecardItemData>;
  analysis: any;
  onScorecardChange: (data: Record<string, ScorecardItemData>) => void;
}

export function QualityScorecardTab({
  scorecardData,
  analysis,
  onScorecardChange,
}: QualityScorecardTabProps) {
  const [attributes, setAttributes] = useState<Attribute[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAutoFilling, setIsAutoFilling] = useState(false);

  useEffect(() => {
    const fetchAttributes = async () => {
      try {
        const { data, error } = await supabase
          .from('quality_attributes')
          .select('*')
          .eq('is_active', true)
          .order('display_order');

        if (error) throw error;
        setAttributes(data || []);
      } catch (error) {
        console.error('Error fetching attributes:', error);
        toast({
          title: 'Error',
          description: 'Failed to load quality attributes.',
          variant: 'destructive',
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchAttributes();
  }, []);

  const handleItemChange = (attributeId: string, data: ScorecardItemData) => {
    onScorecardChange({
      ...scorecardData,
      [attributeId]: data,
    });
  };

  const handleAutoFill = () => {
    if (!analysis?.care_scores) {
      toast({
        title: 'No analysis available',
        description: 'Run call analysis first to auto-fill scorecard.',
        variant: 'destructive',
      });
      return;
    }

    setIsAutoFilling(true);
    
    // Simple auto-fill based on category scores
    const newScorecardData: Record<string, ScorecardItemData> = {};
    
    attributes.forEach((attr) => {
      const categoryScore = analysis.care_scores[attr.category]?.score || 0;
      // If category score is 70+, mark items as passed (simplified logic)
      newScorecardData[attr.id] = {
        passed: categoryScore >= 70,
        notes: `Auto-filled based on AI analysis (${categoryScore}% category score)`,
      };
    });

    onScorecardChange(newScorecardData);
    setIsAutoFilling(false);
    
    toast({
      title: 'Scorecard auto-filled',
      description: 'Review and adjust ratings as needed.',
    });
  };

  // Group attributes by category
  const groupedAttributes = attributes.reduce((acc, attr) => {
    if (!acc[attr.category]) acc[attr.category] = [];
    acc[attr.category].push(attr);
    return acc;
  }, {} as Record<string, Attribute[]>);

  // Calculate overall score
  const totalAttributes = attributes.length;
  const evaluatedItems = attributes.filter((a) => scorecardData[a.id]?.passed !== null);
  const passedItems = evaluatedItems.filter((a) => scorecardData[a.id]?.passed === true);
  const overallScore = evaluatedItems.length > 0 
    ? Math.round((passedItems.length / evaluatedItems.length) * 100) 
    : 0;

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6 text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
          <p className="text-sm text-muted-foreground mt-2">Loading scorecard...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Score Summary */}
      <Card className="bg-gradient-to-r from-primary/10 to-primary/5">
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Overall Quality Score</p>
              <p className={`text-4xl font-bold ${overallScore >= 75 ? 'text-green-600' : overallScore >= 50 ? 'text-yellow-600' : 'text-red-600'}`}>
                {overallScore}%
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">
                {passedItems.length} / {evaluatedItems.length} passed
              </p>
              <p className="text-xs text-muted-foreground">
                {totalAttributes - evaluatedItems.length} not evaluated
              </p>
            </div>
          </div>
          <Progress value={overallScore} className="h-2" />
        </CardContent>
      </Card>

      {/* Auto-fill Button */}
      {analysis && (
        <Button
          onClick={handleAutoFill}
          disabled={isAutoFilling}
          variant="outline"
          className="w-full"
        >
          {isAutoFilling ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Auto-filling...
            </>
          ) : (
            <>
              <Wand2 className="h-4 w-4 mr-2" />
              Auto-fill from AI Analysis
            </>
          )}
        </Button>
      )}

      {/* Scorecard Categories */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4" />
            CARE Framework Scorecard
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {['compassion', 'accountability', 'resolution', 'empathy'].map((category) => (
            groupedAttributes[category] && (
              <ScorecardCategory
                key={category}
                category={category}
                attributes={groupedAttributes[category]}
                scorecardData={scorecardData}
                onItemChange={handleItemChange}
              />
            )
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
