import { useState, useEffect, useMemo } from 'react';
import { Shield, AlertTriangle, Lock, LayoutGrid, List, Plus, Trash2, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { AppRole } from '@/contexts/AuthContext';
import { toast } from 'sonner';

interface PermissionRecord {
  role: AppRole;
  action_code: string;
  action_name: string;
  category: string;
  scope_type: string;
  requires_confirmation: boolean;
  is_dangerous: boolean;
  action_id: string;
  permission_id: string;
}

interface SystemAction {
  id: string;
  action_code: string;
  action_name: string;
  category: string;
  requires_confirmation: boolean;
  is_dangerous: boolean;
}

const ALL_ROLES: AppRole[] = [
  'admin',
  'business_line_manager',
  'operation_manager',
  'team_leader',
  'quality',
  'coach',
  'senior_agent',
  'agent',
  'trainee',
  'trainer',
  'lnd_management',
  'realtime_analyst',
  'reporting_team',
];

const roleColors: Record<string, string> = {
  admin: 'bg-destructive text-destructive-foreground',
  business_line_manager: 'bg-purple-600 text-white',
  operation_manager: 'bg-blue-600 text-white',
  team_leader: 'bg-cyan-600 text-white',
  quality: 'bg-pink-600 text-white',
  coach: 'bg-teal-600 text-white',
  senior_agent: 'bg-slate-600 text-white',
  agent: 'bg-muted text-muted-foreground',
  trainee: 'bg-amber-500 text-black',
  trainer: 'bg-yellow-600 text-black',
  lnd_management: 'bg-orange-600 text-white',
  realtime_analyst: 'bg-green-600 text-white',
  reporting_team: 'bg-indigo-600 text-white',
};

const scopeColors: Record<string, string> = {
  all: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
  team: 'bg-green-500/15 text-green-700 dark:text-green-300 border-green-500/30',
  small_team: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30',
  self: 'bg-muted text-muted-foreground border-border',
};

const SCOPE_OPTIONS = ['all', 'team', 'small_team', 'self'];

const formatRole = (r: string) =>
  r
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

const formatCategory = (c: string) =>
  c
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

export function RolePermissionsSummary() {
  const [permissions, setPermissions] = useState<PermissionRecord[]>([]);
  const [allActions, setAllActions] = useState<SystemAction[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedRole, setSelectedRole] = useState<string>('agent');
  const [viewMode, setViewMode] = useState<'detail' | 'matrix'>('detail');
  const [showGrantDialog, setShowGrantDialog] = useState(false);
  const [grantSelections, setGrantSelections] = useState<Set<string>>(new Set());
  const [grantScope, setGrantScope] = useState('all');
  const [isMutating, setIsMutating] = useState(false);

  useEffect(() => {
    fetchPermissions();
  }, []);

  const fetchPermissions = async () => {
    setIsLoading(true);
    try {
      const [apRes, saRes] = await Promise.all([
        supabase.from('action_permissions').select('id, role, scope_type, action_id, can_execute'),
        supabase.from('system_actions').select('id, action_code, action_name, category, requires_confirmation, is_dangerous'),
      ]);

      if (apRes.error) throw apRes.error;
      if (saRes.error) throw saRes.error;

      setAllActions(saRes.data || []);

      const actionsMap = new Map((saRes.data || []).map((sa: any) => [sa.id, sa]));

      const joined: PermissionRecord[] = (apRes.data || [])
        .filter((ap: any) => ap.can_execute)
        .map((ap: any) => {
          const sa = actionsMap.get(ap.action_id);
          if (!sa) return null;
          return {
            role: ap.role as AppRole,
            action_code: sa.action_code,
            action_name: sa.action_name,
            category: sa.category,
            scope_type: ap.scope_type || 'all',
            requires_confirmation: sa.requires_confirmation || false,
            is_dangerous: sa.is_dangerous || false,
            action_id: ap.action_id,
            permission_id: ap.id,
          };
        })
        .filter(Boolean) as PermissionRecord[];

      setPermissions(joined);
    } catch (err) {
      console.error('Failed to fetch permissions:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Grant permission handler
  const handleGrantPermissions = async () => {
    if (grantSelections.size === 0) {
      toast.error('Select at least one action to grant');
      return;
    }
    setIsMutating(true);
    try {
      const inserts = Array.from(grantSelections).map(actionId => ({
        role: selectedRole as AppRole,
        action_id: actionId,
        scope_type: grantScope,
        can_execute: true,
      }));

      const { error } = await supabase.from('action_permissions').insert(inserts);
      if (error) throw error;

      toast.success(`Granted ${grantSelections.size} permission(s) to ${formatRole(selectedRole)}`);
      setShowGrantDialog(false);
      setGrantSelections(new Set());
      setGrantScope('all');
      fetchPermissions();
    } catch (err: any) {
      console.error('Grant error:', err);
      toast.error(err.message || 'Failed to grant permissions');
    } finally {
      setIsMutating(false);
    }
  };

  // Revoke permission handler
  const handleRevoke = async (permissionId: string, actionName: string) => {
    setIsMutating(true);
    try {
      const { error } = await supabase.from('action_permissions').delete().eq('id', permissionId);
      if (error) throw error;

      toast.success(`Revoked: ${actionName}`);
      fetchPermissions();
    } catch (err: any) {
      console.error('Revoke error:', err);
      toast.error(err.message || 'Failed to revoke permission');
    } finally {
      setIsMutating(false);
    }
  };

  // Change scope handler
  const handleScopeChange = async (permissionId: string, newScope: string) => {
    try {
      const { error } = await supabase
        .from('action_permissions')
        .update({ scope_type: newScope })
        .eq('id', permissionId);
      if (error) throw error;

      toast.success('Scope updated');
      fetchPermissions();
    } catch (err: any) {
      console.error('Scope change error:', err);
      toast.error(err.message || 'Failed to update scope');
    }
  };

  // Group permissions by role
  const permsByRole = useMemo(() => {
    const map = new Map<string, PermissionRecord[]>();
    for (const p of permissions) {
      const arr = map.get(p.role) || [];
      arr.push(p);
      map.set(p.role, arr);
    }
    return map;
  }, [permissions]);

  // For the selected role: group by category
  const selectedRolePerms = useMemo(() => {
    const perms = permsByRole.get(selectedRole) || [];
    const grouped = new Map<string, PermissionRecord[]>();
    for (const p of perms) {
      const arr = grouped.get(p.category) || [];
      arr.push(p);
      grouped.set(p.category, arr);
    }
    return new Map([...grouped.entries()].sort(([a], [b]) => a.localeCompare(b)));
  }, [permsByRole, selectedRole]);

  // Scope breakdown for selected role
  const scopeBreakdown = useMemo(() => {
    const perms = permsByRole.get(selectedRole) || [];
    const counts: Record<string, number> = {};
    for (const p of perms) {
      counts[p.scope_type] = (counts[p.scope_type] || 0) + 1;
    }
    return counts;
  }, [permsByRole, selectedRole]);

  // Actions NOT yet granted to selected role (for grant dialog)
  const ungrantedActions = useMemo(() => {
    const grantedIds = new Set((permsByRole.get(selectedRole) || []).map(p => p.action_id));
    return allActions.filter(a => !grantedIds.has(a.id));
  }, [allActions, permsByRole, selectedRole]);

  // Group ungranted by category
  const ungrantedByCategory = useMemo(() => {
    const grouped = new Map<string, SystemAction[]>();
    for (const a of ungrantedActions) {
      const arr = grouped.get(a.category) || [];
      arr.push(a);
      grouped.set(a.category, arr);
    }
    return new Map([...grouped.entries()].sort(([a], [b]) => a.localeCompare(b)));
  }, [ungrantedActions]);

  // Matrix data: categories x roles
  const matrixData = useMemo(() => {
    const categories = new Set<string>();
    const rolesWithPerms = new Set<string>();
    for (const p of permissions) {
      categories.add(p.category);
      rolesWithPerms.add(p.role);
    }
    const sortedCategories = [...categories].sort();
    const activeRoles = ALL_ROLES.filter((r) => rolesWithPerms.has(r));

    const matrix: Record<string, Record<string, number>> = {};
    for (const cat of sortedCategories) {
      matrix[cat] = {};
      for (const role of activeRoles) {
        matrix[cat][role] = 0;
      }
    }
    for (const p of permissions) {
      if (matrix[p.category]) {
        matrix[p.category][p.role] = (matrix[p.category][p.role] || 0) + 1;
      }
    }
    return { categories: sortedCategories, roles: activeRoles, matrix };
  }, [permissions]);

  const rolesWithData = useMemo(
    () => ALL_ROLES.filter((r) => permsByRole.has(r)),
    [permsByRole]
  );

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-72 mt-2" />
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header with view toggle */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Role Permissions Summary
          </h2>
          <p className="text-sm text-muted-foreground">
            {permissions.length} total permission grants across {rolesWithData.length} roles
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={fetchPermissions} disabled={isMutating}>
            <RefreshCw className={`h-4 w-4 ${isMutating ? 'animate-spin' : ''}`} />
          </Button>
          <Button
            variant={viewMode === 'detail' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setViewMode('detail')}
          >
            <List className="h-4 w-4 mr-1.5" />
            Detail
          </Button>
          <Button
            variant={viewMode === 'matrix' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setViewMode('matrix')}
          >
            <LayoutGrid className="h-4 w-4 mr-1.5" />
            Matrix
          </Button>
        </div>
      </div>

      {viewMode === 'detail' ? (
        <DetailView
          selectedRole={selectedRole}
          onRoleChange={setSelectedRole}
          rolesWithData={rolesWithData}
          allRoles={ALL_ROLES}
          selectedRolePerms={selectedRolePerms}
          scopeBreakdown={scopeBreakdown}
          totalCount={permsByRole.get(selectedRole)?.length || 0}
          onGrant={() => { setGrantSelections(new Set()); setGrantScope('all'); setShowGrantDialog(true); }}
          onRevoke={handleRevoke}
          onScopeChange={handleScopeChange}
          isMutating={isMutating}
        />
      ) : (
        <MatrixView data={matrixData} permsByRole={permsByRole} />
      )}

      {/* Grant Permission Dialog */}
      <Dialog open={showGrantDialog} onOpenChange={setShowGrantDialog}>
        <DialogContent className="max-w-lg max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Grant Permissions to {formatRole(selectedRole)}</DialogTitle>
            <DialogDescription>
              Select actions to grant. {ungrantedActions.length} ungranted action(s) available.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Scope for all selected</label>
              <Select value={grantScope} onValueChange={setGrantScope}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SCOPE_OPTIONS.map(s => (
                    <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <ScrollArea className="h-[40vh] border rounded-md p-3">
              {ungrantedByCategory.size === 0 ? (
                <p className="text-center text-muted-foreground py-4">All actions are already granted to this role.</p>
              ) : (
                <div className="space-y-4">
                  {[...ungrantedByCategory.entries()].map(([category, actions]) => (
                    <div key={category}>
                      <h4 className="text-sm font-semibold text-muted-foreground mb-2">{formatCategory(category)}</h4>
                      <div className="space-y-1">
                        {actions.sort((a, b) => a.action_code.localeCompare(b.action_code)).map(action => (
                          <label key={action.id} className="flex items-center gap-3 py-1.5 px-2 rounded hover:bg-muted/50 cursor-pointer">
                            <Checkbox
                              checked={grantSelections.has(action.id)}
                              onCheckedChange={(checked) => {
                                setGrantSelections(prev => {
                                  const next = new Set(prev);
                                  if (checked) next.add(action.id);
                                  else next.delete(action.id);
                                  return next;
                                });
                              }}
                            />
                            <div className="flex-1 min-w-0">
                              <span className="text-sm font-medium">{action.action_name}</span>
                              <code className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono text-muted-foreground ml-2">{action.action_code}</code>
                            </div>
                            {action.is_dangerous && <AlertTriangle className="h-3.5 w-3.5 text-destructive flex-shrink-0" />}
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowGrantDialog(false)}>Cancel</Button>
            <Button onClick={handleGrantPermissions} disabled={isMutating || grantSelections.size === 0}>
              {isMutating ? 'Granting...' : `Grant ${grantSelections.size} Permission(s)`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ─── Detail View ─── */

interface DetailViewProps {
  selectedRole: string;
  onRoleChange: (role: string) => void;
  rolesWithData: AppRole[];
  allRoles: AppRole[];
  selectedRolePerms: Map<string, PermissionRecord[]>;
  scopeBreakdown: Record<string, number>;
  totalCount: number;
  onGrant: () => void;
  onRevoke: (permissionId: string, actionName: string) => void;
  onScopeChange: (permissionId: string, newScope: string) => void;
  isMutating: boolean;
}

function DetailView({
  selectedRole,
  onRoleChange,
  allRoles,
  selectedRolePerms,
  scopeBreakdown,
  totalCount,
  onGrant,
  onRevoke,
  onScopeChange,
  isMutating,
}: DetailViewProps) {
  return (
    <div className="space-y-4">
      {/* Role selector + stats */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="w-full sm:w-64">
              <Select value={selectedRole} onValueChange={onRoleChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {allRoles.map((role) => (
                    <SelectItem key={role} value={role}>
                      <div className="flex items-center gap-2">
                        <Badge className={`${roleColors[role]} text-xs`}>
                          {formatRole(role)}
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="text-sm font-semibold">
                {totalCount} actions
              </Badge>
              {Object.entries(scopeBreakdown)
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([scope, count]) => (
                  <Badge
                    key={scope}
                    className={`${scopeColors[scope] || 'bg-muted text-muted-foreground'} text-xs`}
                  >
                    {scope.replace('_', ' ')}: {count}
                  </Badge>
                ))}
            </div>

            <div className="ml-auto">
              <Button size="sm" onClick={onGrant}>
                <Plus className="h-4 w-4 mr-1.5" />
                Grant Permission
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Categories accordion */}
      {selectedRolePerms.size === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No permissions granted for this role.
            <div className="mt-3">
              <Button size="sm" variant="outline" onClick={onGrant}>
                <Plus className="h-4 w-4 mr-1.5" />
                Grant First Permission
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-4">
            <Accordion type="multiple" className="w-full">
              {[...selectedRolePerms.entries()].map(([category, actions]) => (
                <AccordionItem key={category} value={category}>
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex items-center gap-3">
                      <span className="font-medium">{formatCategory(category)}</span>
                      <Badge variant="secondary" className="text-xs">
                        {actions.length}
                      </Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-1">
                      {actions
                        .sort((a, b) => a.action_code.localeCompare(b.action_code))
                        .map((action) => (
                          <ActionRow
                            key={action.action_code}
                            action={action}
                            onRevoke={onRevoke}
                            onScopeChange={onScopeChange}
                            isMutating={isMutating}
                          />
                        ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/* ─── Action Row ─── */

interface ActionRowProps {
  action: PermissionRecord;
  onRevoke: (permissionId: string, actionName: string) => void;
  onScopeChange: (permissionId: string, newScope: string) => void;
  isMutating: boolean;
}

function ActionRow({ action, onRevoke, onScopeChange, isMutating }: ActionRowProps) {
  return (
    <TooltipProvider>
      <div className="flex items-center justify-between py-2 px-3 rounded-md hover:bg-muted/50 transition-colors">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <span className="text-sm font-medium truncate">{action.action_name}</span>
          <code className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono text-muted-foreground hidden sm:inline">
            {action.action_code}
          </code>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {action.is_dangerous && (
            <Tooltip>
              <TooltipTrigger>
                <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
              </TooltipTrigger>
              <TooltipContent>Dangerous action</TooltipContent>
            </Tooltip>
          )}
          {action.requires_confirmation && (
            <Tooltip>
              <TooltipTrigger>
                <Lock className="h-3.5 w-3.5 text-amber-500" />
              </TooltipTrigger>
              <TooltipContent>Requires confirmation</TooltipContent>
            </Tooltip>
          )}
          <Select
            value={action.scope_type}
            onValueChange={(val) => onScopeChange(action.permission_id, val)}
          >
            <SelectTrigger className="h-7 w-28 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SCOPE_OPTIONS.map(s => (
                <SelectItem key={s} value={s} className="text-xs">{s.replace('_', ' ')}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                onClick={() => onRevoke(action.permission_id, action.action_name)}
                disabled={isMutating}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Revoke permission</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </TooltipProvider>
  );
}

/* ─── Matrix View ─── */

interface MatrixViewProps {
  data: {
    categories: string[];
    roles: AppRole[];
    matrix: Record<string, Record<string, number>>;
  };
  permsByRole: Map<string, PermissionRecord[]>;
}

function MatrixView({ data, permsByRole }: MatrixViewProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Permission Matrix</CardTitle>
        <CardDescription>Actions count per role and category</CardDescription>
      </CardHeader>
      <CardContent>
        <ScrollArea className="w-full">
          <div className="min-w-[700px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="sticky left-0 bg-background z-10 min-w-[160px]">
                    Category
                  </TableHead>
                  {data.roles.map((role) => (
                    <TableHead key={role} className="text-center min-w-[80px]">
                      <Badge className={`${roleColors[role]} text-[10px] leading-tight`}>
                        {formatRole(role)}
                      </Badge>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.categories.map((cat) => (
                  <TableRow key={cat}>
                    <TableCell className="sticky left-0 bg-background z-10 font-medium text-sm">
                      {formatCategory(cat)}
                    </TableCell>
                    {data.roles.map((role) => {
                      const count = data.matrix[cat]?.[role] || 0;
                      return (
                        <TableCell key={role} className="text-center">
                          {count > 0 ? (
                            <span className="text-sm font-semibold">{count}</span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
                {/* Totals row */}
                <TableRow className="bg-muted/50 font-semibold">
                  <TableCell className="sticky left-0 bg-muted/50 z-10">Total</TableCell>
                  {data.roles.map((role) => (
                    <TableCell key={role} className="text-center">
                      <span className="text-sm font-bold">
                        {permsByRole.get(role)?.length || 0}
                      </span>
                    </TableCell>
                  ))}
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
