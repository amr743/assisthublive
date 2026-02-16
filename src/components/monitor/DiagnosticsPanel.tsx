import { useState } from 'react';
import { Bug, Activity, Loader2, CheckCircle, XCircle, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import type { ApiCallLog } from '@/hooks/useApiDiagnostics';

interface DiagnosticsPanelProps {
  apiCalls: ApiCallLog[];
  onClearLogs: () => void;
}

interface HealthResult {
  auth: { ok: boolean; ms: number; error?: string };
  database: { ok: boolean; ms: number; error?: string };
  storage: { ok: boolean; ms: number; error?: string };
  ai: { ok: boolean; ms: number; error?: string };
}

export function DiagnosticsPanel({ apiCalls, onClearLogs }: DiagnosticsPanelProps) {
  const { role, profile } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [healthResults, setHealthResults] = useState<HealthResult | null>(null);

  // Only show for admin and quality roles
  if (!['admin', 'quality', 'team_leader', 'business_line_manager', 'operation_manager'].includes(role)) {
    return null;
  }

  const runHealthCheck = async () => {
    setIsChecking(true);
    const results: HealthResult = {
      auth: { ok: false, ms: 0 },
      database: { ok: false, ms: 0 },
      storage: { ok: false, ms: 0 },
      ai: { ok: false, ms: 0 },
    };

    try {
      // Check Auth
      const authStart = performance.now();
      const { data: { session }, error: authError } = await supabase.auth.getSession();
      results.auth = {
        ok: !!session && !authError,
        ms: Math.round(performance.now() - authStart),
        error: authError?.message,
      };

      // Check Database
      const dbStart = performance.now();
      const { error: dbError } = await supabase.from('profiles').select('id').limit(1);
      results.database = {
        ok: !dbError,
        ms: Math.round(performance.now() - dbStart),
        error: dbError?.message,
      };

      // Check Storage
      const storageStart = performance.now();
      const { error: storageError } = await supabase.storage.from('audit-uploads').list('', { limit: 1 });
      results.storage = {
        ok: !storageError,
        ms: Math.round(performance.now() - storageStart),
        error: storageError?.message,
      };

      // Check AI (edge function reachability)
      const aiStart = performance.now();
      const { error: aiError } = await supabase.functions.invoke('analyze-call-quality', {
        body: { action: 'health_check' },
      });
      const aiReachable = !aiError || !aiError.message?.includes('404');
      results.ai = {
        ok: aiReachable,
        ms: Math.round(performance.now() - aiStart),
        error: aiReachable ? undefined : aiError?.message,
      };

      setHealthResults(results);
    } catch (err) {
      console.error('Health check failed:', err);
      setHealthResults({
        auth: { ok: false, ms: 0, error: 'Health check failed' },
        database: { ok: false, ms: 0, error: 'Health check failed' },
        storage: { ok: false, ms: 0, error: 'Health check failed' },
        ai: { ok: false, ms: 0, error: 'Health check failed' },
      });
    } finally {
      setIsChecking(false);
    }
  };

  const recentCalls = apiCalls.slice(0, 5);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="mt-6">
      <CollapsibleTrigger asChild>
        <Button variant="outline" size="sm" className="w-full gap-2">
          <Bug className="h-3.5 w-3.5" />
          Developer Diagnostics
          {apiCalls.some(c => c.status === 'error') && (
            <Badge variant="destructive" className="ml-1 text-[10px] px-1.5 py-0">
              {apiCalls.filter(c => c.status === 'error').length}
            </Badge>
          )}
        </Button>
      </CollapsibleTrigger>

      <CollapsibleContent className="mt-3 space-y-4">
        {/* User Context */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Session Info</CardTitle>
          </CardHeader>
          <CardContent className="text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Role</span>
              <Badge variant="outline" className="text-[10px]">{role}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Team ID</span>
              <span className="font-mono">{profile?.team_id?.slice(0, 8) || '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Business Unit</span>
              <span className="font-mono">{profile?.business_unit_id?.slice(0, 8) || '—'}</span>
            </div>
          </CardContent>
        </Card>

        {/* Health Check */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5" />
                Connectivity Health
              </CardTitle>
              <Button size="sm" variant="outline" onClick={runHealthCheck} disabled={isChecking}>
                {isChecking ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Run Check'}
              </Button>
            </div>
          </CardHeader>
          {healthResults && (
            <CardContent className="text-xs space-y-2">
              {Object.entries(healthResults).map(([key, val]) => (
                <div key={key} className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    {val.ok ? (
                      <CheckCircle className="h-3.5 w-3.5 text-green-500" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-destructive" />
                    )}
                    <span className="capitalize">{key}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {val.ok ? (
                      <span className="text-muted-foreground">{val.ms}ms</span>
                    ) : (
                      <span className="text-destructive truncate max-w-[150px]">{val.error}</span>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          )}
        </Card>

        {/* Recent API Calls */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">Recent API Calls</CardTitle>
              {apiCalls.length > 0 && (
                <Button size="sm" variant="ghost" onClick={onClearLogs}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {recentCalls.length === 0 ? (
              <p className="text-xs text-muted-foreground">No API calls recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {recentCalls.map((call) => (
                  <div
                    key={call.id}
                    className="flex items-start justify-between text-xs border-b border-border/50 pb-2 last:border-0"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        {call.status === 'success' ? (
                          <CheckCircle className="h-3 w-3 text-green-500 shrink-0" />
                        ) : (
                          <XCircle className="h-3 w-3 text-destructive shrink-0" />
                        )}
                        <span className="font-mono font-medium">{call.functionName}</span>
                      </div>
                      {call.error && (
                        <p className="text-destructive truncate max-w-[250px] pl-4.5">{call.error}</p>
                      )}
                    </div>
                    <div className="text-right text-muted-foreground shrink-0 ml-2">
                      <div>{call.duration}ms</div>
                      <div>{call.timestamp.toLocaleTimeString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </CollapsibleContent>
    </Collapsible>
  );
}
