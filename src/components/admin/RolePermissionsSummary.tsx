import { useState, useEffect, useMemo } from 'react';
import { Shield, AlertTriangle, Lock, LayoutGrid, List } from 'lucide-react';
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
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { supabase } from '@/integrations/supabase/client';
import { AppRole } from '@/contexts/AuthContext';

interface PermissionRecord {
  role: AppRole;
  action_code: string;
  action_name: string;
  category: string;
  scope_type: string;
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
  const [isLoading, setIsLoading] = useState(true);
  const [selectedRole, setSelectedRole] = useState<string>('agent');
  const [viewMode, setViewMode] = useState<'detail' | 'matrix'>('detail');

  useEffect(() => {
    fetchPermissions();
  }, []);

  const fetchPermissions = async () => {
    setIsLoading(true);
    try {
      // Fetch action_permissions with system_actions join
      const { data: apData, error: apError } = await supabase
        .from('action_permissions')
        .select('role, scope_type, action_id')
        .eq('can_execute', true);

      if (apError) throw apError;

      const { data: saData, error: saError } = await supabase
        .from('system_actions')
        .select('id, action_code, action_name, category, requires_confirmation, is_dangerous');

      if (saError) throw saError;

      // Join client-side
      const actionsMap = new Map(
        (saData || []).map((sa: any) => [sa.id, sa])
      );

      const joined: PermissionRecord[] = (apData || [])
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
    // Sort categories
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

  // Roles that actually have permissions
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
          selectedRolePerms={selectedRolePerms}
          scopeBreakdown={scopeBreakdown}
          totalCount={permsByRole.get(selectedRole)?.length || 0}
        />
      ) : (
        <MatrixView data={matrixData} permsByRole={permsByRole} />
      )}
    </div>
  );
}

/* ─── Detail View ─── */

interface DetailViewProps {
  selectedRole: string;
  onRoleChange: (role: string) => void;
  rolesWithData: AppRole[];
  selectedRolePerms: Map<string, PermissionRecord[]>;
  scopeBreakdown: Record<string, number>;
  totalCount: number;
}

function DetailView({
  selectedRole,
  onRoleChange,
  rolesWithData,
  selectedRolePerms,
  scopeBreakdown,
  totalCount,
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
                  {rolesWithData.map((role) => (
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
          </div>
        </CardContent>
      </Card>

      {/* Categories accordion */}
      {selectedRolePerms.size === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No permissions granted for this role.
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
                          <ActionRow key={action.action_code} action={action} />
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

function ActionRow({ action }: { action: PermissionRecord }) {
  return (
    <TooltipProvider>
      <div className="flex items-center justify-between py-2 px-3 rounded-md hover:bg-muted/50 transition-colors">
        <div className="flex items-center gap-3 min-w-0">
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
          <Badge
            variant="outline"
            className={`text-xs ${scopeColors[action.scope_type] || ''}`}
          >
            {action.scope_type.replace('_', ' ')}
          </Badge>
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
