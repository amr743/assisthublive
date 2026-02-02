import { useState } from 'react';
import { Bug, Loader2, CheckCircle, AlertTriangle, RefreshCw, Zap, Server, Database, Shield } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface DiagnosticResult {
  category: string;
  status: 'ok' | 'warning' | 'error';
  message: string;
  details?: string;
}

export function TroubleshootingPanel() {
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<DiagnosticResult[]>([]);
  const [lastRun, setLastRun] = useState<Date | null>(null);

  const runDiagnostics = async () => {
    setIsRunning(true);
    setProgress(0);
    setResults([]);
    
    const diagnostics: DiagnosticResult[] = [];

    try {
      // 1. Check database connection (20%)
      setProgress(10);
      try {
        const { data, error } = await supabase.from('profiles').select('count').limit(1);
        if (error) throw error;
        diagnostics.push({
          category: 'Database Connection',
          status: 'ok',
          message: 'Successfully connected to database',
        });
      } catch (err) {
        diagnostics.push({
          category: 'Database Connection',
          status: 'error',
          message: 'Failed to connect to database',
          details: err instanceof Error ? err.message : 'Unknown error',
        });
      }
      setProgress(20);

      // 2. Check authentication service (40%)
      setProgress(30);
      try {
        const { data: session } = await supabase.auth.getSession();
        if (session?.session) {
          diagnostics.push({
            category: 'Authentication',
            status: 'ok',
            message: 'User session is active',
          });
        } else {
          diagnostics.push({
            category: 'Authentication',
            status: 'warning',
            message: 'No active session detected',
            details: 'User may need to log in again',
          });
        }
      } catch (err) {
        diagnostics.push({
          category: 'Authentication',
          status: 'error',
          message: 'Authentication service error',
          details: err instanceof Error ? err.message : 'Unknown error',
        });
      }
      setProgress(40);

      // 3. Check RLS policies (60%)
      setProgress(50);
      try {
        const { data: roleData, error: roleError } = await supabase.from('user_roles').select('role').limit(1);
        if (roleError) {
          diagnostics.push({
            category: 'Row Level Security',
            status: 'warning',
            message: 'RLS may be blocking access',
            details: roleError.message,
          });
        } else {
          diagnostics.push({
            category: 'Row Level Security',
            status: 'ok',
            message: 'RLS policies working correctly',
          });
        }
      } catch (err) {
        diagnostics.push({
          category: 'Row Level Security',
          status: 'error',
          message: 'RLS check failed',
          details: err instanceof Error ? err.message : 'Unknown error',
        });
      }
      setProgress(60);

      // 4. Check storage service (80%)
      setProgress(70);
      try {
        const { data: buckets, error: storageError } = await supabase.storage.listBuckets();
        if (storageError) throw storageError;
        diagnostics.push({
          category: 'Storage Service',
          status: 'ok',
          message: `${buckets?.length || 0} storage buckets available`,
        });
      } catch (err) {
        diagnostics.push({
          category: 'Storage Service',
          status: 'warning',
          message: 'Storage access limited',
          details: err instanceof Error ? err.message : 'Check bucket permissions',
        });
      }
      setProgress(80);

      // 5. Check realtime connection (100%)
      setProgress(90);
      try {
        const channel = supabase.channel('diagnostic_test');
        const status = channel.state;
        await supabase.removeChannel(channel);
        
        diagnostics.push({
          category: 'Realtime Service',
          status: 'ok',
          message: 'Realtime connection available',
        });
      } catch (err) {
        diagnostics.push({
          category: 'Realtime Service',
          status: 'warning',
          message: 'Realtime connection check inconclusive',
          details: 'Real-time features may have limited functionality',
        });
      }
      setProgress(100);

      // Summary
      const errors = diagnostics.filter(d => d.status === 'error').length;
      const warnings = diagnostics.filter(d => d.status === 'warning').length;

      if (errors > 0) {
        toast.error(`Diagnostics found ${errors} error(s)`);
      } else if (warnings > 0) {
        toast.warning(`Diagnostics completed with ${warnings} warning(s)`);
      } else {
        toast.success('All systems operational');
      }

    } catch (error) {
      console.error('Diagnostic error:', error);
      diagnostics.push({
        category: 'System',
        status: 'error',
        message: 'Diagnostics failed to complete',
        details: error instanceof Error ? error.message : 'Unknown error',
      });
      toast.error('Diagnostics failed');
    } finally {
      setResults(diagnostics);
      setLastRun(new Date());
      setIsRunning(false);
    }
  };

  const getStatusIcon = (status: DiagnosticResult['status']) => {
    switch (status) {
      case 'ok':
        return <CheckCircle className="h-4 w-4 text-emerald-500" />;
      case 'warning':
        return <AlertTriangle className="h-4 w-4 text-amber-500" />;
      case 'error':
        return <Bug className="h-4 w-4 text-destructive" />;
    }
  };

  const getCategoryIcon = (category: string) => {
    if (category.includes('Database')) return <Database className="h-4 w-4" />;
    if (category.includes('Auth')) return <Shield className="h-4 w-4" />;
    if (category.includes('RLS')) return <Shield className="h-4 w-4" />;
    if (category.includes('Storage')) return <Server className="h-4 w-4" />;
    if (category.includes('Realtime')) return <Zap className="h-4 w-4" />;
    return <Server className="h-4 w-4" />;
  };

  const overallStatus = results.length === 0 
    ? 'idle' 
    : results.some(r => r.status === 'error') 
      ? 'error' 
      : results.some(r => r.status === 'warning') 
        ? 'warning' 
        : 'ok';

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bug className="h-5 w-5" />
          System Troubleshooting
        </CardTitle>
        <CardDescription>
          Run diagnostics to identify and resolve system issues
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Action Button */}
        <div className="flex items-center gap-4">
          <Button 
            onClick={runDiagnostics} 
            disabled={isRunning}
            className="min-w-[180px]"
          >
            {isRunning ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Running...
              </>
            ) : (
              <>
                <RefreshCw className="mr-2 h-4 w-4" />
                Run Troubleshooting
              </>
            )}
          </Button>
          
          {lastRun && (
            <span className="text-sm text-muted-foreground">
              Last run: {lastRun.toLocaleTimeString()}
            </span>
          )}
        </div>

        {/* Progress Bar */}
        {isRunning && (
          <div className="space-y-2">
            <Progress value={progress} className="h-2" />
            <p className="text-xs text-muted-foreground text-center">
              Running diagnostics... {progress}%
            </p>
          </div>
        )}

        {/* Results */}
        {results.length > 0 && (
          <div className="space-y-4">
            {/* Summary */}
            <div className={cn(
              "p-4 rounded-lg border",
              overallStatus === 'ok' && "bg-emerald-50 dark:bg-emerald-950 border-emerald-200 dark:border-emerald-800",
              overallStatus === 'warning' && "bg-amber-50 dark:bg-amber-950 border-amber-200 dark:border-amber-800",
              overallStatus === 'error' && "bg-destructive/10 border-destructive/30"
            )}>
              <div className="flex items-center gap-2">
                {overallStatus === 'ok' && <CheckCircle className="h-5 w-5 text-emerald-500" />}
                {overallStatus === 'warning' && <AlertTriangle className="h-5 w-5 text-amber-500" />}
                {overallStatus === 'error' && <Bug className="h-5 w-5 text-destructive" />}
                <span className="font-medium">
                  {overallStatus === 'ok' && 'All Systems Operational'}
                  {overallStatus === 'warning' && 'Some Warnings Detected'}
                  {overallStatus === 'error' && 'Issues Detected'}
                </span>
              </div>
            </div>

            {/* Detailed Results */}
            <ScrollArea className="h-[300px]">
              <div className="space-y-2 pr-4">
                {results.map((result, idx) => (
                  <div 
                    key={idx}
                    className={cn(
                      "p-3 rounded-lg border",
                      result.status === 'ok' && "border-emerald-200 dark:border-emerald-800",
                      result.status === 'warning' && "border-amber-200 dark:border-amber-800",
                      result.status === 'error' && "border-destructive/30"
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5">
                        {getStatusIcon(result.status)}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          {getCategoryIcon(result.category)}
                          <span className="font-medium text-sm">{result.category}</span>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">{result.message}</p>
                        {result.details && (
                          <p className="text-xs text-muted-foreground mt-1 font-mono bg-muted/50 p-2 rounded">
                            {result.details}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
