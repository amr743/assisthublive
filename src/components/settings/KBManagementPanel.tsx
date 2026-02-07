import { useState } from 'react';
import { BookOpen, Loader2, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useNavigate } from 'react-router-dom';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

export function KBManagementPanel() {
  const [isSeeding, setIsSeeding] = useState(false);
  const [lastResult, setLastResult] = useState<string | null>(null);
  const navigate = useNavigate();

  const handleSeedArticles = async () => {
    setIsSeeding(true);
    setLastResult(null);
    try {
      const { data, error } = await supabase.functions.invoke('seed-kb-articles', {
        method: 'POST',
        body: {},
      });

      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Seed operation failed');

      const msg = data.message || 'Articles seeded successfully';
      setLastResult(msg);
      toast.success(msg);
    } catch (err: any) {
      console.error('Seed KB error:', err);
      const errorMsg = err?.message || 'Failed to seed articles';
      setLastResult(`Error: ${errorMsg}`);
      toast.error(errorMsg);
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BookOpen className="h-5 w-5" />
          Knowledge Base Management
        </CardTitle>
        <CardDescription>
          Seed and manage the KB article library. The seed operation is idempotent — safe to run multiple times.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-3">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button disabled={isSeeding} variant="default">
                {isSeeding ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Seeding articles...
                  </>
                ) : (
                  <>
                    <BookOpen className="h-4 w-4" />
                    Seed KB Pack v1
                  </>
                )}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Seed Knowledge Base Pack v1?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will insert or update 70+ knowledge articles across 9 categories and 30+ topics.
                  Existing articles with matching article numbers will be updated. New articles will be created.
                  This operation is safe to run multiple times.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleSeedArticles}>
                  Proceed with Seeding
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <Button variant="outline" onClick={() => navigate('/knowledge-base')}>
            <ExternalLink className="h-4 w-4" />
            View Knowledge Base
          </Button>
        </div>

        {lastResult && (
          <div className={`p-3 rounded-md text-sm ${lastResult.startsWith('Error') ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary'}`}>
            {lastResult}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
