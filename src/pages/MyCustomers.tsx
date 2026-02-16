import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Search, ExternalLink, Phone, AlertTriangle, TrendingUp, Lock, Unlock } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { useAuditLog } from '@/hooks/useAuditLog';

interface CustomerRow {
  id: string;
  student_id: string;
  name: string;
  age: number;
  phone: string;
  student_level: string | null;
  class_consumption_pct: number | null;
  pool_category: string | null;
  follow_up_plan: string | null;
  follow_up_day: string | null;
  behavior_remark: string | null;
  potential: string | null;
  is_expired: boolean;
  created_by: string;
  updated_at: string;
}

const isIncomplete = (c: CustomerRow) =>
  c.age === 0 || c.phone === '—' || c.phone === '--' || c.name.startsWith('Student ');

const formatPotential = (p: string | null) => {
  if (!p) return '—';
  return p === 'class_consumption' ? 'Class Consumption' : 'Referral';
};

export default function MyCustomers() {
  const { user, role } = useAuth();
  const navigate = useNavigate();
  const { logAction } = useAuditLog();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [filteredCustomers, setFilteredCustomers] = useState<CustomerRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [poolFilter, setPoolFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<string>('updated_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [fixedStatusMap, setFixedStatusMap] = useState<Record<string, string | null>>({});
  const [remarkCache, setRemarkCache] = useState<Record<string, { text: string; date: string } | null>>({});

  const isManagement = ['admin', 'business_line_manager', 'operation_manager', 'team_leader'].includes(role);

  useEffect(() => {
    fetchCustomers();
  }, [user]);

  useEffect(() => {
    const channel = supabase
      .channel('my-customers-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'customers' }, () => fetchCustomers())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const fetchCustomers = async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('customers')
        .select('id, student_id, name, age, phone, student_level, class_consumption_pct, pool_category, follow_up_plan, follow_up_day, behavior_remark, created_by, updated_at, is_expired')
        .order('updated_at', { ascending: false })
        .limit(500);

      if (error) throw error;
      // Cast to include potential which may not be in generated types yet
      const rows = (data || []) as unknown as CustomerRow[];
      setCustomers(rows);
      setFilteredCustomers(rows);

      // Batch-fetch fixed_status for all student IDs
      if (rows.length > 0) {
        fetchFixedStatuses(rows.map(c => c.student_id));
      }
    } catch (error: any) {
      console.error('Error fetching customers:', error);
      toast.error('Failed to load customers');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchFixedStatuses = async (studentIds: string[]) => {
    const statusMap: Record<string, string | null> = {};
    // Fetch in batches of 20
    for (let i = 0; i < studentIds.length; i += 20) {
      const batch = studentIds.slice(i, i + 20);
      const { data } = await supabase
        .from('leads_database' as any)
        .select('student_id, fixed_status')
        .in('student_id', batch);
      if (data) {
        for (const row of data as any[]) {
          statusMap[row.student_id] = row.fixed_status || null;
        }
      }
    }
    setFixedStatusMap(statusMap);
  };

  const fetchLastRemark = useCallback(async (customerId: string) => {
    if (remarkCache[customerId] !== undefined) return;
    try {
      const { data, error } = await supabase
        .from('customer_remarks')
        .select('remark_text, created_at')
        .eq('customer_id', customerId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!error && data) {
        setRemarkCache(prev => ({ ...prev, [customerId]: { text: data.remark_text, date: data.created_at } }));
      } else {
        setRemarkCache(prev => ({ ...prev, [customerId]: null }));
      }
    } catch {
      setRemarkCache(prev => ({ ...prev, [customerId]: null }));
    }
  }, [remarkCache]);

  useEffect(() => {
    let result = [...customers];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(c =>
        c.student_id.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.includes(q))
      );
    }

    if (poolFilter === 'incomplete') {
      result = result.filter(isIncomplete);
    } else if (poolFilter === 'expired') {
      result = result.filter(c => c.is_expired === true);
    } else if (poolFilter !== 'all') {
      result = result.filter(c => {
        const consumption = c.class_consumption_pct ?? 0;
        if (poolFilter === '0') return consumption === 0;
        if (poolFilter === '1-7') return consumption >= 1 && consumption <= 7;
        if (poolFilter === '8+') return consumption >= 8;
        return true;
      });
    }

    result.sort((a, b) => {
      let aVal: any = a[sortField as keyof CustomerRow];
      let bVal: any = b[sortField as keyof CustomerRow];
      if (aVal == null) aVal = '';
      if (bVal == null) bVal = '';
      if (typeof aVal === 'string') aVal = aVal.toLowerCase();
      if (typeof bVal === 'string') bVal = bVal.toLowerCase();
      if (sortDir === 'asc') return aVal > bVal ? 1 : -1;
      return aVal < bVal ? 1 : -1;
    });

    setFilteredCustomers(result);
  }, [searchQuery, poolFilter, sortField, sortDir, customers]);

  const getPoolBadge = (consumption: number | null) => {
    if (consumption === null || consumption === undefined) return <Badge variant="outline">N/A</Badge>;
    if (consumption === 0) return <Badge variant="destructive">Zero Pool</Badge>;
    if (consumption >= 1 && consumption <= 7) return <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/30">Pool 1-7</Badge>;
    if (consumption >= 8) return <Badge className="bg-green-500/10 text-green-600 border-green-500/30">Pool 8+</Badge>;
    return <Badge variant="outline">{consumption}</Badge>;
  };

  const getFixedBadge = (studentId: string) => {
    const status = fixedStatusMap[studentId];
    if (!status) return <Badge variant="outline" className="text-[10px] px-1.5">N/A</Badge>;
    if (status.toLowerCase() === 'fixed') {
      return <Badge className="bg-green-500/10 text-green-600 border-green-500/30 text-[10px] px-1.5"><Lock className="h-3 w-3 mr-0.5" />Fixed</Badge>;
    }
    return <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/30 text-[10px] px-1.5"><Unlock className="h-3 w-3 mr-0.5" />Unfixed</Badge>;
  };

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const incompleteCount = customers.filter(isIncomplete).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">My Customers</h1>
        <p className="text-muted-foreground">
          {isManagement ? 'All customer profiles in your scope' : 'Your assigned customer profiles'}
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by Student ID, Name, or Phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={poolFilter} onValueChange={setPoolFilter}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Filter by Pool" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Pools</SelectItem>
                <SelectItem value="0">Zero Pool</SelectItem>
                <SelectItem value="1-7">Pool 1-7</SelectItem>
                <SelectItem value="8+">Pool 8+</SelectItem>
                <SelectItem value="expired">Expired (0 Cards)</SelectItem>
                <SelectItem value="incomplete">Incomplete Profiles</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Customers</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{customers.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Zero Pool</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">
              {customers.filter(c => (c.class_consumption_pct ?? 0) === 0).length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pool 1-7</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">
              {customers.filter(c => {
                const v = c.class_consumption_pct ?? 0;
                return v >= 1 && v <= 7;
              }).length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pool 8+</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {customers.filter(c => (c.class_consumption_pct ?? 0) >= 8).length}
            </div>
          </CardContent>
        </Card>
        <Card className={incompleteCount > 0 ? 'border-amber-500/50' : ''}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Incomplete</CardTitle>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">{incompleteCount}</div>
            {incompleteCount > 0 && (
              <Button
                variant="link"
                size="sm"
                className="p-0 h-auto text-xs text-amber-600"
                onClick={() => setPoolFilter('incomplete')}
              >
                Show incomplete
              </Button>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Customer Table */}
      <Card>
        <CardHeader>
          <CardTitle>Customer Profiles</CardTitle>
          <CardDescription>
            {filteredCustomers.length} of {customers.length} customers shown
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">Loading...</div>
          ) : filteredCustomers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Users className="h-12 w-12 mb-4 opacity-50" />
              <p className="text-lg font-medium">No customers found</p>
              <p className="text-sm">Try adjusting your search or filters</p>
            </div>
          ) : (
            <ScrollArea className="h-[500px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8"></TableHead>
                    <TableHead className="cursor-pointer" onClick={() => handleSort('student_id')}>
                      Student ID {sortField === 'student_id' && (sortDir === 'asc' ? '↑' : '↓')}
                    </TableHead>
                    <TableHead className="cursor-pointer" onClick={() => handleSort('name')}>
                      Name {sortField === 'name' && (sortDir === 'asc' ? '↑' : '↓')}
                    </TableHead>
                    <TableHead>Level</TableHead>
                    <TableHead className="cursor-pointer" onClick={() => handleSort('class_consumption_pct')}>
                      Consumption {sortField === 'class_consumption_pct' && (sortDir === 'asc' ? '↑' : '↓')}
                    </TableHead>
                    <TableHead>Pool</TableHead>
                    <TableHead>Follow-up</TableHead>
                    <TableHead>Potential</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="cursor-pointer" onClick={() => handleSort('updated_at')}>
                      Last Updated {sortField === 'updated_at' && (sortDir === 'asc' ? '↑' : '↓')}
                    </TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCustomers.map((customer) => (
                    <TableRow
                      key={customer.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => {
                        logAction('view_customer', `Viewed customer ${customer.name} (${customer.student_id})`, 'customer', customer.id);
                        navigate(`/customer/${customer.id}`);
                      }}
                    >
                      <TableCell className="w-8 px-2">
                        {isIncomplete(customer) && (
                          <span className="inline-block h-2.5 w-2.5 rounded-full bg-amber-500" title="Incomplete profile" />
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-sm">{customer.student_id}</TableCell>
                      <TableCell className="font-medium">
                        {customer.name}
                        {customer.is_expired && (
                          <Badge variant="destructive" className="ml-2 text-[10px] px-1.5 py-0">
                            Expired
                          </Badge>
                        )}
                        {isIncomplete(customer) && (
                          <Badge variant="outline" className="ml-2 text-amber-600 border-amber-500/30 text-[10px] px-1.5 py-0">
                            Incomplete
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>{customer.student_level || '—'}</TableCell>
                      <TableCell>{customer.class_consumption_pct ?? '—'}</TableCell>
                      <TableCell>{getPoolBadge(customer.class_consumption_pct)}</TableCell>
                      <TableCell>
                        {customer.follow_up_plan ? (
                          <Badge variant="outline">{customer.follow_up_plan} / {customer.follow_up_day || '—'}</Badge>
                        ) : '—'}
                      </TableCell>
                      <TableCell>
                        {customer.potential ? (
                          <Badge variant="outline" className="text-[10px] px-1.5">
                            <TrendingUp className="h-3 w-3 mr-0.5" />
                            {formatPotential(customer.potential)}
                          </Badge>
                        ) : '—'}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        {getFixedBadge(customer.student_id)}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <HoverCard openDelay={200}>
                          <HoverCardTrigger asChild>
                            <span
                              className="text-xs text-muted-foreground underline decoration-dotted cursor-help"
                              onMouseEnter={() => fetchLastRemark(customer.id)}
                            >
                              {new Date(customer.updated_at).toLocaleDateString()}
                            </span>
                          </HoverCardTrigger>
                          <HoverCardContent className="w-72" side="left">
                            <div className="space-y-1">
                              <p className="text-xs font-semibold text-foreground">Last Remark</p>
                              {remarkCache[customer.id] === undefined ? (
                                <p className="text-xs text-muted-foreground">Loading...</p>
                              ) : remarkCache[customer.id] === null ? (
                                <p className="text-xs text-muted-foreground italic">No remarks yet</p>
                              ) : (
                                <>
                                  <p className="text-sm text-foreground">{remarkCache[customer.id]!.text}</p>
                                  <p className="text-[10px] text-muted-foreground">
                                    {new Date(remarkCache[customer.id]!.date).toLocaleString()}
                                  </p>
                                </>
                              )}
                            </div>
                          </HoverCardContent>
                        </HoverCard>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => navigate(`/customer/${customer.id}`)}
                            title="View Profile"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => navigate(`/start-live-call?customerId=${customer.id}&callType=follow_up`)}
                            title="Start Call"
                          >
                            <Phone className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
