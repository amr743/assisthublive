import { useState, useEffect } from 'react';
import { History, Search, RefreshCw, UserPlus, ShieldOff, ShieldCheck, Key, Calendar } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { formatDistanceToNow, format } from 'date-fns';

interface CredentialLog {
  id: string;
  user_id: string | null;
  action_type: string;
  performed_by: string;
  target_email: string;
  target_crm_name: string | null;
  target_role: string | null;
  details: any;
  ip_address: string | null;
  created_at: string;
  performer_name?: string;
}

const ACTION_ICONS: Record<string, React.ReactNode> = {
  create: <UserPlus className="h-4 w-4 text-green-500" />,
  reset: <Key className="h-4 w-4 text-blue-500" />,
  revoke: <ShieldOff className="h-4 w-4 text-destructive" />,
  reactivate: <ShieldCheck className="h-4 w-4 text-green-500" />,
};

const ACTION_LABELS: Record<string, string> = {
  create: 'Created',
  reset: 'Password Reset',
  revoke: 'Access Revoked',
  reactivate: 'Reactivated',
};

const ACTION_VARIANTS: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  create: 'default',
  reset: 'secondary',
  revoke: 'destructive',
  reactivate: 'outline',
};

export function CredentialLogsViewer() {
  const [logs, setLogs] = useState<CredentialLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      // Fetch logs
      const { data: logsData, error: logsError } = await supabase
        .from('credential_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (logsError) throw logsError;

      if (!logsData || logsData.length === 0) {
        setLogs([]);
        return;
      }

      // Get unique performer IDs
      const performerIds = [...new Set(logsData.map((l) => l.performed_by))];

      // Fetch performer names
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('user_id, name')
        .in('user_id', performerIds);

      const performerMap = new Map<string, string>();
      if (profilesData) {
        profilesData.forEach((p) => performerMap.set(p.user_id, p.name));
      }

      // Merge performer names into logs
      const logsWithPerformers = logsData.map((log) => ({
        ...log,
        performer_name: performerMap.get(log.performed_by) || 'Unknown',
      }));

      setLogs(logsWithPerformers);
    } catch (error) {
      console.error('Error fetching logs:', error);
      toast.error('Failed to load credential logs');
    } finally {
      setIsLoading(false);
    }
  };

  // Filter logs
  const filteredLogs = logs.filter((log) => {
    const matchesSearch =
      searchQuery.trim() === '' ||
      log.target_email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (log.target_crm_name && log.target_crm_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (log.performer_name && log.performer_name.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesType = filterType === 'all' || log.action_type === filterType;

    return matchesSearch && matchesType;
  });

  const formatRole = (role: string | null) => {
    if (!role) return '-';
    return role
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              Credential Operation Logs
            </CardTitle>
            <CardDescription>
              Audit trail of all credential management operations.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={fetchLogs} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="flex gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by email, CRM name, or performer..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Filter by action" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Actions</SelectItem>
              <SelectItem value="create">Created</SelectItem>
              <SelectItem value="reset">Password Reset</SelectItem>
              <SelectItem value="revoke">Revoked</SelectItem>
              <SelectItem value="reactivate">Reactivated</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-4">
          <div className="bg-muted rounded-lg p-3 text-center">
            <p className="text-2xl font-bold text-green-500">
              {logs.filter((l) => l.action_type === 'create').length}
            </p>
            <p className="text-xs text-muted-foreground">Created</p>
          </div>
          <div className="bg-muted rounded-lg p-3 text-center">
            <p className="text-2xl font-bold text-blue-500">
              {logs.filter((l) => l.action_type === 'reset').length}
            </p>
            <p className="text-xs text-muted-foreground">Resets</p>
          </div>
          <div className="bg-muted rounded-lg p-3 text-center">
            <p className="text-2xl font-bold text-destructive">
              {logs.filter((l) => l.action_type === 'revoke').length}
            </p>
            <p className="text-xs text-muted-foreground">Revoked</p>
          </div>
          <div className="bg-muted rounded-lg p-3 text-center">
            <p className="text-2xl font-bold">
              {logs.filter((l) => l.action_type === 'reactivate').length}
            </p>
            <p className="text-xs text-muted-foreground">Reactivated</p>
          </div>
        </div>

        {/* Logs Table */}
        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground">Loading logs...</div>
        ) : filteredLogs.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            {logs.length === 0 ? 'No credential operations logged yet.' : 'No logs match your search.'}
          </div>
        ) : (
          <div className="border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Action</TableHead>
                  <TableHead>Target User</TableHead>
                  <TableHead>CRM Name</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Performed By</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {ACTION_ICONS[log.action_type]}
                        <Badge variant={ACTION_VARIANTS[log.action_type]}>
                          {ACTION_LABELS[log.action_type]}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">{log.target_email}</TableCell>
                    <TableCell>
                      <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                        {log.target_crm_name || '-'}
                      </code>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatRole(log.target_role)}
                    </TableCell>
                    <TableCell className="text-sm">{log.performer_name}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Calendar className="h-3 w-3" />
                        <span title={format(new Date(log.created_at), 'PPpp')}>
                          {formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {filteredLogs.length > 0 && (
          <p className="text-sm text-muted-foreground text-center">
            Showing {filteredLogs.length} of {logs.length} logs
          </p>
        )}
      </CardContent>
    </Card>
  );
}
