import { useState, useEffect } from 'react';
import { Search, Users, Snowflake, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { MultiSelectFilter } from '@/components/customers/MultiSelectFilter';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useCustomerProfile } from '@/contexts/CustomerProfileContext';
import { toast } from 'sonner';
import { PoolBadge } from '@/components/customers/PoolBadge';
import { computePoolCategory } from '@/lib/poolUtils';


interface LeadRow {
  id: string;
  student_id: string;
  student_name: string | null;
  cm_name: string | null;
  team_name: string | null;
  pool_category: string | null;
  follow_up_status: string | null;
  student_level: string | null;
  class_consumption_this_month: number | null;
  class_consumption_last_month: number | null;
  class_consumption_total: number | null;
  last_contact_date: string | null;
  import_date: string;
  registration_date?: string | null;
  // Enriched from customers table
  customer_id?: string | null;
  has_fixed_schedule?: boolean;
  iur_unit?: string | null;
  iur_booking_status?: string | null;
  freeze_months?: string[];
  class_consumption_pct?: number | null;
  customer_class_consumption_last_month?: number | null;
  follow_up_plan?: string | null;
  follow_up_day?: string | null;
  potential?: string | null;
  updated_at?: string | null;
  customer_name?: string | null;
}

const formatRegDate = (d: string | null | undefined) => {
  if (!d) return '—';
  try {
    const date = new Date(d);
    if (isNaN(date.getTime())) return '—';
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch { return '—'; }
};

const formatPotential = (p: string | null) => {
  if (!p) return '—';
  if (p === 'class_consumption') return 'Class Consumption';
  if (p === 'both') return 'Both';
  return 'Referral';
};

export default function AssignedCustomersTab() {
  const { profile } = useAuth();
  const { openCustomerProfile } = useCustomerProfile();
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [filtered, setFiltered] = useState<LeadRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<string>('student_id');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [cardFilter, setCardFilter] = useState<string | null>(null);
  const [consumptionFilter, setConsumptionFilter] = useState<string[]>([]);
  const [consumptionLastMonthFilter, setConsumptionLastMonthFilter] = useState<string[]>([]);
  const [iurUnitFilter, setIurUnitFilter] = useState<string[]>([]);
  const [poolMultiFilter, setPoolMultiFilter] = useState<string[]>([]);
  const [lpNameFilter, setLpNameFilter] = useState<string[]>([]);

  const handleCardFilter = (filter: string) => {
    setCardFilter(prev => prev === filter ? null : filter);
  };

  useEffect(() => {
    fetchLeads();
  }, [profile]);

  // Realtime subscription to refresh when customers are updated (e.g. freeze changes)
  useEffect(() => {
    const channel = supabase
      .channel('assigned-customers-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'customers' }, () => fetchLeads())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [profile]);

  const fetchLeads = async () => {
    if (!profile?.crm_name) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .rpc('get_leads_by_cm_name', { p_cm_name: profile.crm_name });

      if (error) throw error;
      const rawLeads = (data || []) as LeadRow[];

      // Enrich with customer data (batch to avoid .in() limit)
      const studentIds = rawLeads.map(l => l.student_id);
      const BATCH = 500;
      let customersData: any[] = [];
      for (let i = 0; i < studentIds.length; i += BATCH) {
        const batch = studentIds.slice(i, i + BATCH);
        const { data } = await supabase
          .from('customers')
          .select('id, student_id, name, has_fixed_schedule, iur_unit, iur_booking_status, freeze_months, class_consumption_pct, class_consumption_last_month, follow_up_plan, follow_up_day, potential, updated_at')
          .in('student_id', batch);
        customersData = [...customersData, ...(data || [])];
      }

      const customerMap: Record<string, any> = {};
      (customersData || []).forEach((c: any) => {
        customerMap[c.student_id] = c;
      });

      const enriched = rawLeads.map(l => ({
        ...l,
        customer_id: customerMap[l.student_id]?.id ?? null,
        customer_name: customerMap[l.student_id]?.name ?? null,
        has_fixed_schedule: customerMap[l.student_id]?.has_fixed_schedule ?? false,
        iur_unit: customerMap[l.student_id]?.iur_unit ?? null,
        iur_booking_status: customerMap[l.student_id]?.iur_booking_status ?? null,
        freeze_months: customerMap[l.student_id]?.freeze_months ?? [],
        class_consumption_pct: customerMap[l.student_id]?.class_consumption_pct ?? null,
        customer_class_consumption_last_month: customerMap[l.student_id]?.class_consumption_last_month ?? null,
        follow_up_plan: customerMap[l.student_id]?.follow_up_plan ?? null,
        follow_up_day: customerMap[l.student_id]?.follow_up_day ?? null,
        potential: customerMap[l.student_id]?.potential ?? null,
        updated_at: customerMap[l.student_id]?.updated_at ?? null,
      }));

      setLeads(enriched);
      setFiltered(enriched);
    } catch (err: any) {
      console.error('Error fetching assigned leads:', err);
      toast.error('Failed to load assigned customers');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let result = [...leads];
    if (cardFilter) {
      const now = new Date();
      const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      if (cardFilter === 'no_fixed_schedule') result = result.filter(l => !l.has_fixed_schedule);
      else if (cardFilter === 'iur') result = result.filter(l => l.iur_unit != null && l.iur_unit !== '');
      else if (cardFilter === 'freeze') result = result.filter(l => (l.freeze_months || []).includes(currentMonth));
      else if (cardFilter === 'zero_pool') result = result.filter(l => l.class_consumption_pct === 0);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(l =>
        l.student_id.toLowerCase().includes(q) ||
        (l.student_name || '').toLowerCase().includes(q) ||
        (l.customer_name || '').toLowerCase().includes(q)
      );
    }
    if (consumptionFilter.length > 0) {
      result = result.filter(l => consumptionFilter.includes(String(l.class_consumption_pct ?? -999)));
    }
    if (consumptionLastMonthFilter.length > 0) {
      result = result.filter(l => {
        const v = l.class_consumption_last_month ?? l.customer_class_consumption_last_month ?? -999;
        return consumptionLastMonthFilter.includes(String(v));
      });
    }
    if (iurUnitFilter.length > 0) {
      result = result.filter(l => l.iur_unit && iurUnitFilter.includes(l.iur_unit));
    }
    if (poolMultiFilter.length > 0) {
      result = result.filter(l => poolMultiFilter.includes(computePoolCategory(l.registration_date)));
    }
    if (lpNameFilter.length > 0) {
      result = result.filter(l => l.cm_name && lpNameFilter.includes(l.cm_name));
    }
    result.sort((a, b) => {
      let aVal: any = (a as any)[sortField] ?? '';
      let bVal: any = (b as any)[sortField] ?? '';
      if (typeof aVal === 'string') aVal = aVal.toLowerCase();
      if (typeof bVal === 'string') bVal = bVal.toLowerCase();
      return sortDir === 'asc' ? (aVal > bVal ? 1 : -1) : (aVal < bVal ? 1 : -1);
    });
    setFiltered(result);
  }, [searchQuery, leads, sortField, sortDir, cardFilter, consumptionFilter, consumptionLastMonthFilter, iurUnitFilter, poolMultiFilter, lpNameFilter]);

  const consumptionValues = [...new Set(leads.map(l => l.class_consumption_pct).filter(v => v !== null && v !== undefined))].sort((a, b) => (a as number) - (b as number)) as number[];
  const consumptionLastMonthValues = [...new Set(leads.map(l => l.class_consumption_last_month ?? l.customer_class_consumption_last_month).filter(v => v !== null && v !== undefined))].sort((a, b) => (a as number) - (b as number)) as number[];
  const iurUnitValues = [...new Set(leads.map(l => l.iur_unit).filter(v => v != null && v !== ''))].sort() as string[];
  const lpNameValues = [...new Set(leads.map(l => l.cm_name).filter(v => v != null && v !== ''))].sort() as string[];

  const handleSort = (field: string) => {
    if (sortField === field) setSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('asc'); }
  };

  const currentMonth = (() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  })();

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by Student ID or Name..."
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
            <MultiSelectFilter
              label="LP-Name"
              values={lpNameValues}
              selected={lpNameFilter}
              onSelectionChange={setLpNameFilter}
              className="w-[200px]"
            />
          </div>
        </CardContent>
      </Card>

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <Card className={`cursor-pointer transition-all hover:shadow-md ${cardFilter === null ? 'ring-2 ring-primary' : ''}`} onClick={() => setCardFilter(null)}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Customers</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{leads.length}</div></CardContent>
        </Card>
        <Card className={`cursor-pointer transition-all hover:shadow-md ${cardFilter === 'zero_pool' ? 'ring-2 ring-primary' : ''}`} onClick={() => handleCardFilter('zero_pool')}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Zero Pool</CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-destructive">{leads.filter(l => l.class_consumption_pct === 0).length}</div></CardContent>
        </Card>
        <Card className={`cursor-pointer transition-all hover:shadow-md ${cardFilter === 'no_fixed_schedule' ? 'ring-2 ring-primary' : ''}`} onClick={() => handleCardFilter('no_fixed_schedule')}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">No Fixed Schedule</CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-primary">{leads.filter(l => !l.has_fixed_schedule).length}</div></CardContent>
        </Card>
        <Card className={`cursor-pointer transition-all hover:shadow-md ${cardFilter === 'iur' ? 'ring-2 ring-primary' : ''}`} onClick={() => handleCardFilter('iur')}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">IUR</CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-amber-600">{leads.filter(l => l.iur_unit != null && l.iur_unit !== '').length}</div></CardContent>
        </Card>
        <Card className={`cursor-pointer transition-all hover:shadow-md ${cardFilter === 'freeze' ? 'ring-2 ring-primary' : ''}`} onClick={() => handleCardFilter('freeze')}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Freeze</CardTitle>
            <Snowflake className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-500">
              {leads.filter(l => (l.freeze_months || []).includes(currentMonth)).length}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Assigned Customers</CardTitle>
          <CardDescription>
            {filtered.length} leads assigned to {profile?.crm_name || 'you'} from the leads database
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">Loading...</div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Users className="h-12 w-12 mb-4 opacity-50" />
              <p className="text-lg font-medium">No assigned customers found</p>
              <p className="text-sm">No leads match your CRM name in the database</p>
            </div>
          ) : (
            <ScrollArea className="h-[500px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="cursor-pointer" onClick={() => handleSort('student_id')}>
                      Student ID {sortField === 'student_id' && (sortDir === 'asc' ? '↑' : '↓')}
                    </TableHead>
                    <TableHead className="cursor-pointer" onClick={() => handleSort('student_name')}>
                      Name {sortField === 'student_name' && (sortDir === 'asc' ? '↑' : '↓')}
                    </TableHead>
                    <TableHead className="cursor-pointer" onClick={() => handleSort('cm_name')}>
                      LP-Name {sortField === 'cm_name' && (sortDir === 'asc' ? '↑' : '↓')}
                    </TableHead>
                    <TableHead>Level</TableHead>
                    <TableHead className="cursor-pointer" onClick={() => handleSort('class_consumption_pct')}>
                      Consumption {sortField === 'class_consumption_pct' && (sortDir === 'asc' ? '↑' : '↓')}
                    </TableHead>
                    <TableHead className="cursor-pointer" onClick={() => handleSort('customer_class_consumption_last_month')}>
                      Consumption Last Month {sortField === 'customer_class_consumption_last_month' && (sortDir === 'asc' ? '↑' : '↓')}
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
                  {filtered.map((lead) => (
                    <TableRow
                      key={lead.id}
                      className={`${lead.customer_id ? 'cursor-pointer hover:bg-muted/50' : ''}`}
                      onClick={() => {
                        if (lead.customer_id) {
                          openCustomerProfile(lead.customer_id);
                        }
                      }}
                    >
                      <TableCell className="font-mono text-sm">{lead.student_id}</TableCell>
                      <TableCell className="font-medium">{lead.customer_name || lead.student_name || '—'}</TableCell>
                      <TableCell className="text-sm">{lead.cm_name || '—'}</TableCell>
                      <TableCell>{lead.student_level || '—'}</TableCell>
                      <TableCell>{lead.class_consumption_pct ?? '—'}</TableCell>
                      <TableCell>{lead.class_consumption_last_month ?? lead.customer_class_consumption_last_month ?? '—'}</TableCell>
                        <TableCell><PoolBadge registrationDate={lead.registration_date} /></TableCell>
                       <TableCell>
                         {lead.iur_unit ? (
                          <Badge variant="outline" className="text-xs">{lead.iur_unit}</Badge>
                        ) : '—'}
                       </TableCell>
                      <TableCell>
                        {lead.iur_booking_status ? (() => {
                          const s = lead.iur_booking_status!.toLowerCase();
                          const colorClass = s.includes('attend') ? 'bg-green-500/10 text-green-600 border-green-500/30'
                            : s.includes('open') ? 'bg-blue-500/10 text-blue-600 border-blue-500/30'
                            : s.includes('cancel') ? 'bg-destructive/10 text-destructive border-destructive/30'
                            : s.includes('absent') ? 'bg-amber-500/10 text-amber-600 border-amber-500/30'
                            : 'bg-muted text-muted-foreground';
                          return <Badge variant="outline" className={`text-[10px] ${colorClass}`}>{lead.iur_booking_status}</Badge>;
                        })() : '—'}
                      </TableCell>
                      <TableCell>
                        {lead.follow_up_plan ? (
                          <Badge variant="outline">{lead.follow_up_plan} / {lead.follow_up_day || '—'}</Badge>
                        ) : '—'}
                      </TableCell>
                      <TableCell>
                        {lead.potential ? (
                          <Badge variant="outline" className="text-[10px] px-1.5">
                            <TrendingUp className="h-3 w-3 mr-0.5" />
                            {formatPotential(lead.potential)}
                          </Badge>
                        ) : '—'}
                      </TableCell>
                      <TableCell>
                        {lead.has_fixed_schedule ? (
                          <Badge className="bg-green-500/10 text-green-600 border-green-500/30">Yes</Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground">No</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {lead.updated_at ? new Date(lead.updated_at).toLocaleDateString() : '—'}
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
