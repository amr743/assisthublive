import { useState, useEffect, useCallback } from 'react';
import { Users, Search, TrendingUp, Snowflake } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

import { MultiSelectFilter } from '@/components/customers/MultiSelectFilter';
import { ScrollArea } from '@/components/ui/scroll-area';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useCustomerProfile } from '@/contexts/CustomerProfileContext';
import { toast } from 'sonner';
import { useAuditLog } from '@/hooks/useAuditLog';
import AssignedCustomersTab from '@/components/customers/AssignedCustomersTab';
import TeamCustomersTab from '@/components/customers/TeamCustomersTab';
import { BulkReassignDialog } from '@/components/customers/BulkReassignDialog';
import { PoolBadge } from '@/components/customers/PoolBadge';
import { computePoolCategory } from '@/lib/poolUtils';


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
  created_by: string;
  updated_at: string;
  registration_date?: string | null;
  class_consumption_last_month?: number | null;
  has_fixed_schedule?: boolean;
  freeze_months?: string[];
  iur_unit?: string | null;
  iur_booking_status?: string | null;
}

const isIncomplete = (c: CustomerRow) =>
  c.age === 0 || c.phone === '—' || c.phone === '--' || c.name.startsWith('Student ') || c.name === 'Unknown';

const formatPotential = (p: string | null) => {
  if (!p) return '—';
  if (p === 'class_consumption') return 'Class Consumption';
  if (p === 'both') return 'Both';
  return 'Referral';
};

export default function MyCustomers() {
  const { user, role } = useAuth();
  const { openCustomerProfile } = useCustomerProfile();
  const { logAction } = useAuditLog();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [filteredCustomers, setFilteredCustomers] = useState<CustomerRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [poolFilter, setPoolFilter] = useState<string>('all');
  const [consumptionFilter, setConsumptionFilter] = useState<string[]>([]);
  const [consumptionLastMonthFilter, setConsumptionLastMonthFilter] = useState<string[]>([]);
  const [iurUnitFilter, setIurUnitFilter] = useState<string[]>([]);
  const [poolMultiFilter, setPoolMultiFilter] = useState<string[]>([]);
  const [sortField, setSortField] = useState<string>('updated_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [cardFilter, setCardFilter] = useState<string | null>(null);
  const [remarkCache, setRemarkCache] = useState<Record<string, { text: string; date: string } | null>>({});

  const handleCardFilter = (filter: string) => {
    setCardFilter(prev => prev === filter ? null : filter);
  };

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

  const PAGE_SIZE = 500;

  const fetchCustomers = async (loadMore = false) => {
    if (!user) return;
    if (loadMore) {
      setLoadingMore(true);
    } else {
      setIsLoading(true);
    }
    try {
      const offset = loadMore ? customers.length : 0;
      const { data, count, error } = await supabase
        .from('customers')
        .select('id, student_id, name, age, phone, student_level, class_consumption_pct, class_consumption_last_month, pool_category, follow_up_plan, follow_up_day, behavior_remark, created_by, updated_at, has_fixed_schedule, freeze_months, iur_unit, iur_booking_status, registration_date', { count: 'exact' })
        .order('updated_at', { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);

      if (error) throw error;
      const rows = ((data || []) as unknown as CustomerRow[]);

      if (loadMore) {
        setCustomers(prev => [...prev, ...rows]);
      } else {
        setCustomers(rows);
      }
      setTotalCount(count ?? 0);
      setHasMore(rows.length === PAGE_SIZE);
    } catch (error: any) {
      console.error('Error fetching customers:', error);
      toast.error('Failed to load customers');
    } finally {
      setIsLoading(false);
      setLoadingMore(false);
    }
  };

  // Fixed status fetch removed - column no longer exists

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

    // Card filter
    if (cardFilter) {
      const now = new Date();
      const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      if (cardFilter === 'no_fixed_schedule') result = result.filter(c => !c.has_fixed_schedule);
      else if (cardFilter === 'iur') result = result.filter(c => c.iur_unit != null && c.iur_unit !== '');
      else if (cardFilter === 'freeze') result = result.filter(c => (c.freeze_months || []).includes(currentMonth));
      else if (cardFilter === 'zero_pool') result = result.filter(c => c.class_consumption_pct === 0);
    }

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
    }

    if (consumptionFilter.length > 0) {
      result = result.filter(c => consumptionFilter.includes(String(c.class_consumption_pct ?? -999)));
    }

    if (consumptionLastMonthFilter.length > 0) {
      result = result.filter(c => consumptionLastMonthFilter.includes(String(c.class_consumption_last_month ?? -999)));
    }

    if (iurUnitFilter.length > 0) {
      result = result.filter(c => c.iur_unit && iurUnitFilter.includes(c.iur_unit));
    }

    if (poolMultiFilter.length > 0) {
      result = result.filter(c => poolMultiFilter.includes(computePoolCategory(c.registration_date)));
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
  }, [searchQuery, poolFilter, consumptionFilter, consumptionLastMonthFilter, iurUnitFilter, poolMultiFilter, sortField, sortDir, customers, cardFilter]);

  const consumptionValues = [...new Set(customers.map(c => c.class_consumption_pct).filter(v => v !== null && v !== undefined))].sort((a, b) => (a as number) - (b as number)) as number[];
  const consumptionLastMonthValues = [...new Set(customers.map(c => c.class_consumption_last_month).filter(v => v !== null && v !== undefined))].sort((a, b) => (a as number) - (b as number)) as number[];
  const iurUnitValues = [...new Set(customers.map(c => c.iur_unit).filter(v => v != null && v !== ''))].sort() as string[];

  const formatRegDate = (d: string | null | undefined) => {
    if (!d) return '—';
    try {
      const date = new Date(d);
      if (isNaN(date.getTime())) return '—';
      return date.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch { return '—'; }
  };


  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  if (role === 'team_leader') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">My Customers</h1>
          <p className="text-muted-foreground">Manage your assigned leads and team customer profiles</p>
        </div>
        <Tabs defaultValue="assigned" className="w-full">
          <TabsList>
            <TabsTrigger value="assigned">Assigned Customers</TabsTrigger>
            <TabsTrigger value="team">Team's Customers</TabsTrigger>
          </TabsList>
          <TabsContent value="assigned">
            <AssignedCustomersTab />
          </TabsContent>
          <TabsContent value="team">
            <TeamCustomersTab />
          </TabsContent>
        </Tabs>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">My Customers</h1>
          <p className="text-muted-foreground">
            {isManagement ? 'All customer profiles in your scope' : 'Your assigned customer profiles'}
          </p>
        </div>
        {role === 'admin' && (
          <BulkReassignDialog onReassigned={fetchCustomers} />
        )}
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
            <MultiSelectFilter
              label="Consumption"
              values={consumptionValues}
              selected={consumptionFilter}
              onSelectionChange={setConsumptionFilter}
            />
            <MultiSelectFilter
              label="Last Month"
              values={consumptionLastMonthValues}
              selected={consumptionLastMonthFilter}
              onSelectionChange={setConsumptionLastMonthFilter}
              className="w-[220px]"
            />
            <MultiSelectFilter
              label="IUR Unit"
              values={iurUnitValues}
              selected={iurUnitFilter}
              onSelectionChange={setIurUnitFilter}
              className="w-[180px]"
            />
            <MultiSelectFilter
              label="Pool"
              values={['M0', 'M1', 'UPGRADE', 'PERIOD']}
              selected={poolMultiFilter}
              onSelectionChange={setPoolMultiFilter}
              className="w-[180px]"
            />
          </div>
        </CardContent>
      </Card>

      {/* Stats - Clickable Filters */}
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <Card
          className={`cursor-pointer transition-all hover:shadow-md ${cardFilter === null ? 'ring-2 ring-primary' : ''}`}
          onClick={() => setCardFilter(null)}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Customers</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{customers.length}</div>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer transition-all hover:shadow-md ${cardFilter === 'zero_pool' ? 'ring-2 ring-primary' : ''}`}
          onClick={() => handleCardFilter('zero_pool')}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Zero Pool</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">
              {customers.filter(c => c.class_consumption_pct === 0).length}
            </div>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer transition-all hover:shadow-md ${cardFilter === 'no_fixed_schedule' ? 'ring-2 ring-primary' : ''}`}
          onClick={() => handleCardFilter('no_fixed_schedule')}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">No Fixed Schedule</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">
              {customers.filter(c => !c.has_fixed_schedule).length}
            </div>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer transition-all hover:shadow-md ${cardFilter === 'iur' ? 'ring-2 ring-primary' : ''}`}
          onClick={() => handleCardFilter('iur')}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">IUR</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600">
              {customers.filter(c => c.iur_unit != null && c.iur_unit !== '').length}
            </div>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer transition-all hover:shadow-md ${cardFilter === 'freeze' ? 'ring-2 ring-primary' : ''}`}
          onClick={() => handleCardFilter('freeze')}
        >
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Freeze</CardTitle>
            <Snowflake className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-500">
              {customers.filter(c => {
                const now = new Date();
                const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
                return (c.freeze_months || []).includes(currentMonth);
              }).length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Customer Table */}
      <Card>
        <CardHeader>
          <CardTitle>Customer Profiles</CardTitle>
          <CardDescription>
            Showing {customers.length} of {totalCount} total customers{filteredCustomers.length !== customers.length ? ` (${filteredCustomers.length} after filters)` : ''}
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
                    <TableHead className="cursor-pointer" onClick={() => handleSort('class_consumption_last_month')}>
                      Consumption Last Month {sortField === 'class_consumption_last_month' && (sortDir === 'asc' ? '↑' : '↓')}
                    </TableHead>
                     <TableHead>Pool</TableHead>
                     <TableHead>IUR Unit</TableHead>
                     <TableHead>Booking Status</TableHead>
                    <TableHead>Follow-up</TableHead>
                    <TableHead>Potential</TableHead>
                    <TableHead>Fixed Schedule</TableHead>
                    <TableHead className="cursor-pointer" onClick={() => handleSort('updated_at')}>
                      Last Updated {sortField === 'updated_at' && (sortDir === 'asc' ? '↑' : '↓')}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCustomers.map((customer) => (
                    <TableRow
                      key={customer.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => {
                        logAction('view_customer', `Viewed customer ${customer.name} (${customer.student_id})`, 'customer', customer.id);
                        openCustomerProfile(customer.id);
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
                        {isIncomplete(customer) && (
                          <Badge variant="outline" className="ml-2 text-amber-600 border-amber-500/30 text-[10px] px-1.5 py-0">
                            Incomplete
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>{customer.student_level || '—'}</TableCell>
                      <TableCell>{customer.class_consumption_pct ?? '—'}</TableCell>
                      <TableCell>{customer.class_consumption_last_month ?? '—'}</TableCell>
                       <TableCell><PoolBadge registrationDate={customer.registration_date} /></TableCell>
                       <TableCell>
                        {customer.iur_unit ? (
                          <Badge variant="outline" className="text-xs">{customer.iur_unit}</Badge>
                        ) : '—'}
                      </TableCell>
                      <TableCell>
                        {customer.iur_booking_status ? (() => {
                          const s = customer.iur_booking_status!.toLowerCase();
                          const colorClass = s.includes('attend') ? 'bg-green-500/10 text-green-600 border-green-500/30'
                            : s.includes('open') ? 'bg-blue-500/10 text-blue-600 border-blue-500/30'
                            : s.includes('cancel') ? 'bg-destructive/10 text-destructive border-destructive/30'
                            : s.includes('absent') ? 'bg-amber-500/10 text-amber-600 border-amber-500/30'
                            : 'bg-muted text-muted-foreground';
                          return <Badge variant="outline" className={`text-[10px] ${colorClass}`}>{customer.iur_booking_status}</Badge>;
                        })() : '—'}
                      </TableCell>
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
                      <TableCell>
                        {customer.has_fixed_schedule ? (
                          <Badge className="bg-green-500/10 text-green-600 border-green-500/30">Yes</Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground">No</Badge>
                        )}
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
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
          {hasMore && (
            <div className="flex justify-center pt-4">
              <Button
                variant="outline"
                onClick={() => fetchCustomers(true)}
                disabled={loadingMore}
              >
                {loadingMore ? 'Loading...' : `Load More (${customers.length} of ${totalCount})`}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
