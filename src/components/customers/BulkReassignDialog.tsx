import { useState, useEffect } from 'react';
import { UserPlus, Check, AlertCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface UnassignedCustomer {
  id: string;
  student_id: string;
  name: string;
  created_by: string;
  pool_category: string | null;
  cm_name_from_leads?: string | null;
}

interface AgentOption {
  user_id: string;
  name: string;
  crm_name: string | null;
}

export function BulkReassignDialog({ onReassigned }: { onReassigned?: () => void }) {
  const [open, setOpen] = useState(false);
  const [customers, setCustomers] = useState<UnassignedCustomer[]>([]);
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [targetAgent, setTargetAgent] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [isReassigning, setIsReassigning] = useState(false);

  useEffect(() => {
    if (open) {
      fetchData();
    }
  }, [open]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      // Get current user (admin) id
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Get customers created by admin (fallback owner) — these are the ones needing reassignment
      // We look for customers whose created_by is an admin user
      const { data: adminRoles } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'admin');

      const adminIds = (adminRoles || []).map((r: any) => r.user_id);

      if (adminIds.length === 0) {
        setCustomers([]);
        setIsLoading(false);
        return;
      }

      const { data: custData } = await supabase
        .from('customers')
        .select('id, student_id, name, created_by, pool_category')
        .in('created_by', adminIds)
        .order('name');

      const rawCustomers = (custData || []) as UnassignedCustomer[];

      // Enrich with cm_name from leads_database
      if (rawCustomers.length > 0) {
        const studentIds = rawCustomers.map(c => c.student_id);
        const { data: leadsData } = await supabase
          .from('leads_database')
          .select('student_id, cm_name')
          .in('student_id', studentIds);

        const leadsMap: Record<string, string | null> = {};
        (leadsData || []).forEach((l: any) => {
          leadsMap[l.student_id] = l.cm_name;
        });

        rawCustomers.forEach(c => {
          c.cm_name_from_leads = leadsMap[c.student_id] ?? null;
        });
      }

      setCustomers(rawCustomers);

      // Get all non-admin agents
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('user_id, name, crm_name')
        .eq('is_active', true)
        .order('name');

      // Filter out admin users
      const nonAdminProfiles = (profilesData || []).filter(
        (p: any) => !adminIds.includes(p.user_id)
      );

      setAgents(nonAdminProfiles as AgentOption[]);
    } catch (err: any) {
      console.error('Error loading reassign data:', err);
      toast.error('Failed to load data');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === customers.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(customers.map(c => c.id)));
    }
  };

  const handleReassign = async () => {
    if (!targetAgent || selectedIds.size === 0) return;
    setIsReassigning(true);

    try {
      const { error } = await supabase
        .from('customers')
        .update({ created_by: targetAgent, updated_at: new Date().toISOString() })
        .in('id', Array.from(selectedIds));

      if (error) throw error;

      toast.success(`Reassigned ${selectedIds.size} customers successfully`);
      setSelectedIds(new Set());
      setTargetAgent('');
      onReassigned?.();
      fetchData(); // Refresh list
    } catch (err: any) {
      console.error('Reassign error:', err);
      toast.error('Failed to reassign customers');
    } finally {
      setIsReassigning(false);
    }
  };

  // Auto-match: select all customers whose cm_name matches the selected agent's crm_name
  const handleAutoMatch = () => {
    if (!targetAgent) return;
    const agent = agents.find(a => a.user_id === targetAgent);
    if (!agent?.crm_name) {
      toast.info('Selected agent has no CRM name set');
      return;
    }
    const agentCrm = agent.crm_name.toLowerCase().trim();
    const matched = customers.filter(c =>
      c.cm_name_from_leads?.toLowerCase().trim() === agentCrm
    );
    setSelectedIds(new Set(matched.map(c => c.id)));
    toast.info(`Auto-selected ${matched.length} customers matching "${agent.crm_name}"`);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <UserPlus className="mr-2 h-4 w-4" />
          Reassign Customers
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle>Bulk Reassign Customers</DialogTitle>
          <DialogDescription>
            Reassign customer profiles created with admin as fallback owner to the correct agent.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="py-8 text-center text-muted-foreground">Loading...</div>
        ) : customers.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground flex flex-col items-center gap-2">
            <Check className="h-8 w-8 text-green-500" />
            <p>All customer profiles are already assigned to agents.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Agent selector + auto-match */}
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <label className="text-sm font-medium mb-1 block">Target Agent</label>
                <Select value={targetAgent} onValueChange={setTargetAgent}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select an agent..." />
                  </SelectTrigger>
                  <SelectContent>
                    {agents.map(a => (
                      <SelectItem key={a.user_id} value={a.user_id}>
                        {a.name} {a.crm_name ? `(${a.crm_name})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button variant="outline" size="sm" onClick={handleAutoMatch} disabled={!targetAgent}>
                Auto-Match
              </Button>
            </div>

            {/* Info */}
            <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded-lg p-2">
              <AlertCircle className="h-3 w-3 shrink-0" />
              <span>
                {customers.length} customers are currently owned by an admin account.
                Select customers and an agent to reassign them.
              </span>
            </div>

            {/* Table */}
            <ScrollArea className="h-[350px] border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        checked={selectedIds.size === customers.length && customers.length > 0}
                        onCheckedChange={toggleAll}
                      />
                    </TableHead>
                    <TableHead>Student ID</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>LP Name (Leads)</TableHead>
                    <TableHead>Pool</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.map(c => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <Checkbox
                          checked={selectedIds.has(c.id)}
                          onCheckedChange={() => toggleSelect(c.id)}
                        />
                      </TableCell>
                      <TableCell className="font-mono text-sm">{c.student_id}</TableCell>
                      <TableCell>{c.name}</TableCell>
                      <TableCell>
                        {c.cm_name_from_leads ? (
                          <Badge variant="outline" className="text-xs">{c.cm_name_from_leads}</Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {c.pool_category ? (
                          <Badge variant="outline" className="text-xs">{c.pool_category}</Badge>
                        ) : '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>

            {/* Action */}
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                {selectedIds.size} selected
              </span>
              <Button
                onClick={handleReassign}
                disabled={isReassigning || selectedIds.size === 0 || !targetAgent}
              >
                {isReassigning ? 'Reassigning...' : `Reassign ${selectedIds.size} Customers`}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
