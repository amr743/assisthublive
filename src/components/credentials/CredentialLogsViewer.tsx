import { useState, useEffect, useMemo } from 'react';
import { History, Search, Filter, Download, RefreshCw, UserPlus, KeyRound, ShieldOff, ShieldCheck, Calendar } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { format, subDays, startOfDay } from 'date-fns';
import Papa from 'papaparse';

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
  performer_profile?: {
    name: string;
    crm_name: string | null;
  };
}

const ACTION_ICONS: Record<string, React.ReactNode> = {
  create: <UserPlus className="h-4 w-4 text-green-500" />,
  reset: <KeyRound className="h-4 w-4 text-blue-500" />,
  revoke: <ShieldOff className="h-4 w-4 text-red-500" />,
  reactivate: <ShieldCheck className="h-4 w-4 text-emerald-500" />,
  password_reset_approved: <KeyRound className="h-4 w-4 text-green-500" />,
  password_reset_denied: <KeyRound className="h-4 w-4 text-red-500" />,
};

const ACTION_LABELS: Record<string, string> = {
  create: 'Created',
  reset: 'Password Reset',
  revoke: 'Revoked',
  reactivate: 'Reactivated',
  password_reset_approved: 'Reset Approved',
  password_reset_denied: 'Reset Denied',
};

const DATE_RANGES = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: 'all', label: 'All time' },
];

export function CredentialLogsViewer() {
  const [logs, setLogs] = useState<CredentialLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('all');
  const [dateRange, setDateRange] = useState('30');

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      let query = supabase
        .from('credential_logs')
        .select('*')
        .order('created_at', { ascending: false });

      // Date filter
      if (dateRange !== 'all') {
        const days = parseInt(dateRange);
        const startDate = startOfDay(subDays(new Date(), days)).toISOString();
        query = query.gte('created_at', startDate);
      }

      // Action type filter
      if (actionFilter !== 'all') {
        query = query.eq('action_type', actionFilter);
      }

      const { data, error } = await query.limit(500);

      if (error) throw error;

      // Fetch performer names
      const performerIds = [...new Set((data || []).map(log => log.performed_by))];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, name, crm_name')
        .in('user_id', performerIds);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);

      const logsWithPerformers = (data || []).map(log => ({
        ...log,
        performer_profile: profileMap.get(log.performed_by),
      }));

      setLogs(logsWithPerformers);
    } catch (error) {
      console.error('Error fetching credential logs:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [actionFilter, dateRange]);

  // Filter by search query
  const filteredLogs = useMemo(() => {
    if (!searchQuery) return logs;
    const query = searchQuery.toLowerCase();
    return logs.filter(log =>
      log.target_email?.toLowerCase().includes(query) ||
      log.target_crm_name?.toLowerCase().includes(query) ||
      log.performer_profile?.name?.toLowerCase().includes(query) ||
      log.performer_profile?.crm_name?.toLowerCase().includes(query)
    );
  }, [logs, searchQuery]);

  // Statistics
  const stats = useMemo(() => {
    const total = logs.length;
    const creates = logs.filter(l => l.action_type === 'create').length;
    const resets = logs.filter(l => l.action_type === 'reset' || l.action_type === 'password_reset_approved').length;
    const revokes = logs.filter(l => l.action_type === 'revoke').length;
    const reactivates = logs.filter(l => l.action_type === 'reactivate').length;
    const denied = logs.filter(l => l.action_type === 'password_reset_denied').length;
    return { total, creates, resets, revokes, reactivates, denied };
  }, [logs]);

  const handleExport = () => {
    const exportData = filteredLogs.map(log => ({
      date: format(new Date(log.created_at), 'yyyy-MM-dd HH:mm:ss'),
      action: ACTION_LABELS[log.action_type] || log.action_type,
      target_email: log.target_email,
      target_crm_name: log.target_crm_name || '',
      target_role: log.target_role || '',
      performed_by: log.performer_profile?.name || log.performed_by,
      performer_crm: log.performer_profile?.crm_name || '',
    }));

    const csv = Papa.unparse(exportData);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `credential_logs_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="h-5 w-5" />
          Credential Operation Logs
        </CardTitle>
        <CardDescription>
          Track all credential operations including user creation, password resets, and access changes.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Statistics */}
        <div className="grid grid-cols-5 gap-4">
          <div className="bg-muted/50 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold">{stats.total}</div>
            <div className="text-xs text-muted-foreground">Total</div>
          </div>
          <div className="bg-green-500/10 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-green-600">{stats.creates}</div>
            <div className="text-xs text-green-600">Created</div>
          </div>
          <div className="bg-blue-500/10 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-blue-600">{stats.resets}</div>
            <div className="text-xs text-blue-600">Resets</div>
          </div>
          <div className="bg-destructive/10 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-destructive">{stats.revokes}</div>
            <div className="text-xs text-destructive">Revoked</div>
          </div>
          <div className="bg-emerald-500/10 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-emerald-600">{stats.reactivates}</div>
            <div className="text-xs text-emerald-600">Reactivated</div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by email, CRM name, or performer..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          <Select value={actionFilter} onValueChange={setActionFilter}>
            <SelectTrigger className="w-[180px]">
              <Filter className="h-4 w-4 mr-2" />
              <SelectValue placeholder="Action" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Actions</SelectItem>
              <SelectItem value="create">Created</SelectItem>
              <SelectItem value="reset">Password Reset</SelectItem>
              <SelectItem value="password_reset_approved">Reset Approved</SelectItem>
              <SelectItem value="password_reset_denied">Reset Denied</SelectItem>
              <SelectItem value="revoke">Revoked</SelectItem>
              <SelectItem value="reactivate">Reactivated</SelectItem>
            </SelectContent>
          </Select>

          <Select value={dateRange} onValueChange={setDateRange}>
            <SelectTrigger className="w-[150px]">
              <Calendar className="h-4 w-4 mr-2" />
              <SelectValue placeholder="Date range" />
            </SelectTrigger>
            <SelectContent>
              {DATE_RANGES.map(range => (
                <SelectItem key={range.value} value={range.value}>
                  {range.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button variant="outline" size="icon" onClick={fetchLogs} disabled={isLoading}>
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>

          <Button variant="outline" onClick={handleExport} disabled={filteredLogs.length === 0}>
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>

        {/* Table */}
        <div className="border rounded-lg overflow-hidden">
          <div className="max-h-[500px] overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Action</TableHead>
                  <TableHead>Target User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Performed By</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto"></div>
                    </TableCell>
                  </TableRow>
                ) : filteredLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No logs found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {ACTION_ICONS[log.action_type] || <History className="h-4 w-4" />}
                          <Badge variant={
                            log.action_type === 'create' ? 'default' :
                            log.action_type === 'reset' ? 'secondary' :
                            log.action_type === 'revoke' ? 'destructive' : 'outline'
                          }>
                            {ACTION_LABELS[log.action_type] || log.action_type}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <div className="font-mono text-sm">{log.target_email}</div>
                          {log.target_crm_name && (
                            <div className="text-xs text-muted-foreground">{log.target_crm_name}</div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {log.target_role && (
                          <Badge variant="outline">{log.target_role}</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium">{log.performer_profile?.name || 'Unknown'}</div>
                          {log.performer_profile?.crm_name && (
                            <div className="text-xs text-muted-foreground">{log.performer_profile.crm_name}</div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(new Date(log.created_at), 'MMM d, yyyy HH:mm')}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Results count */}
        <div className="text-sm text-muted-foreground">
          Showing {filteredLogs.length} of {logs.length} logs
        </div>
      </CardContent>
    </Card>
  );
}
