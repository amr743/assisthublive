import { useState, useEffect } from 'react';
import { Search, Users } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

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
  class_consumption_total: number | null;
  last_contact_date: string | null;
  import_date: string;
}

export default function AssignedCustomersTab() {
  const { profile } = useAuth();
  const [leads, setLeads] = useState<LeadRow[]>([]);
  const [filtered, setFiltered] = useState<LeadRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<string>('student_id');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [cardFilter, setCardFilter] = useState<string | null>(null);

  const handleCardFilter = (filter: string) => {
    setCardFilter(prev => prev === filter ? null : filter);
  };

  useEffect(() => {
    fetchLeads();
  }, [profile]);

  const fetchLeads = async () => {
    if (!profile?.crm_name) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .rpc('get_leads_by_cm_name', { p_cm_name: profile.crm_name });

      if (error) throw error;
      setLeads((data || []) as LeadRow[]);
      setFiltered((data || []) as LeadRow[]);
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
      if (cardFilter === 'zero_consumption') result = result.filter(l => (l.class_consumption_this_month ?? 0) === 0);
      else if (cardFilter === 'has_consumption') result = result.filter(l => (l.class_consumption_this_month ?? 0) > 0);
      else if (cardFilter === 'no_contact') result = result.filter(l => !l.last_contact_date);
      else if (cardFilter === 'has_followup') result = result.filter(l => !!l.follow_up_status);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(l =>
        l.student_id.toLowerCase().includes(q) ||
        (l.student_name || '').toLowerCase().includes(q)
      );
    }
    result.sort((a, b) => {
      let aVal: any = (a as any)[sortField] ?? '';
      let bVal: any = (b as any)[sortField] ?? '';
      if (typeof aVal === 'string') aVal = aVal.toLowerCase();
      if (typeof bVal === 'string') bVal = bVal.toLowerCase();
      return sortDir === 'asc' ? (aVal > bVal ? 1 : -1) : (aVal < bVal ? 1 : -1);
    });
    setFiltered(result);
  }, [searchQuery, leads, sortField, sortDir, cardFilter]);

  const handleSort = (field: string) => {
    if (sortField === field) setSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('asc'); }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="pt-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by Student ID or Name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-5">
        <Card className={`cursor-pointer transition-all hover:shadow-md ${cardFilter === null ? 'ring-2 ring-primary' : ''}`} onClick={() => setCardFilter(null)}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Assigned</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{leads.length}</div></CardContent>
        </Card>
        <Card className={`cursor-pointer transition-all hover:shadow-md ${cardFilter === 'zero_consumption' ? 'ring-2 ring-primary' : ''}`} onClick={() => handleCardFilter('zero_consumption')}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Zero Consumption</CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-destructive">{leads.filter(l => (l.class_consumption_this_month ?? 0) === 0).length}</div></CardContent>
        </Card>
        <Card className={`cursor-pointer transition-all hover:shadow-md ${cardFilter === 'has_consumption' ? 'ring-2 ring-primary' : ''}`} onClick={() => handleCardFilter('has_consumption')}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Consumption</CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{leads.filter(l => (l.class_consumption_this_month ?? 0) > 0).length}</div></CardContent>
        </Card>
        <Card className={`cursor-pointer transition-all hover:shadow-md ${cardFilter === 'no_contact' ? 'ring-2 ring-primary' : ''}`} onClick={() => handleCardFilter('no_contact')}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">No Contact</CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-amber-600">{leads.filter(l => !l.last_contact_date).length}</div></CardContent>
        </Card>
        <Card className={`cursor-pointer transition-all hover:shadow-md ${cardFilter === 'has_followup' ? 'ring-2 ring-primary' : ''}`} onClick={() => handleCardFilter('has_followup')}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">With Follow-up</CardTitle>
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-primary">{leads.filter(l => !!l.follow_up_status).length}</div></CardContent>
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
                    <TableHead>Level</TableHead>
                    <TableHead>Pool Category</TableHead>
                    <TableHead>Follow-up Status</TableHead>
                    <TableHead className="cursor-pointer" onClick={() => handleSort('class_consumption_this_month')}>
                      Consumption (Month) {sortField === 'class_consumption_this_month' && (sortDir === 'asc' ? '↑' : '↓')}
                    </TableHead>
                    <TableHead>Consumption (Total)</TableHead>
                    <TableHead>Team</TableHead>
                    <TableHead>Last Contact</TableHead>
                    <TableHead>Import Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((lead) => (
                    <TableRow key={lead.id}>
                      <TableCell className="font-mono text-sm">{lead.student_id}</TableCell>
                      <TableCell className="font-medium">{lead.student_name || '—'}</TableCell>
                      <TableCell>{lead.student_level || '—'}</TableCell>
                      <TableCell>
                        {lead.pool_category ? (
                          <Badge variant="outline">{lead.pool_category}</Badge>
                        ) : '—'}
                      </TableCell>
                      <TableCell>{lead.follow_up_status || '—'}</TableCell>
                      <TableCell>{lead.class_consumption_this_month ?? '—'}</TableCell>
                      <TableCell>{lead.class_consumption_total ?? '—'}</TableCell>
                      <TableCell>{lead.team_name || '—'}</TableCell>
                      <TableCell>{lead.last_contact_date || '—'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{lead.import_date}</TableCell>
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
