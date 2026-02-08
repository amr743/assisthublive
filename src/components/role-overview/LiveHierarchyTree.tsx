import { useState, useEffect, useCallback } from 'react';
import { Users, User, Building, Shield, BarChart, GraduationCap, AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { HierarchyNode, TreeNode, roleColors } from './HierarchyTreeNode';

interface Profile {
  id: string;
  name: string | null;
  crm_name: string | null;
  team_id: string | null;
  small_team_id: string | null;
  business_unit_id: string | null;
  is_active: boolean;
  role: string | null;
}

interface Team {
  id: string;
  name: string;
  leader_id: string | null;
}

interface BusinessUnit {
  id: string;
  name: string;
  manager_id: string | null;
}

function getRoleIcon(role: string | null): React.ReactNode {
  switch (role) {
    case 'admin': return <Shield className="h-4 w-4" />;
    case 'business_line_manager': return <Building className="h-4 w-4" />;
    case 'operation_manager': return <BarChart className="h-4 w-4" />;
    case 'team_leader': return <Users className="h-4 w-4" />;
    case 'trainer':
    case 'trainee':
    case 'lnd_management': return <GraduationCap className="h-4 w-4" />;
    default: return <User className="h-4 w-4" />;
  }
}

function formatLabel(profile: Profile): string {
  const displayName = profile.name || 'Unknown';
  const crm = profile.crm_name ? ` (${profile.crm_name})` : '';
  return `${displayName}${crm}`;
}

function countDescendants(node: HierarchyNode): number {
  if (!node.children || node.children.length === 0) return 0;
  return node.children.reduce((sum, child) => sum + 1 + countDescendants(child), 0);
}

function buildTree(
  businessUnits: BusinessUnit[],
  teams: Team[],
  profiles: Profile[]
): HierarchyNode[] {
  const profilesByTeam = new Map<string, Profile[]>();
  const profilesBySmallTeam = new Map<string, Profile[]>();
  const profilesById = new Map<string, Profile>();

  profiles.forEach(p => {
    profilesById.set(p.id, p);
    if (p.team_id) {
      const list = profilesByTeam.get(p.team_id) || [];
      list.push(p);
      profilesByTeam.set(p.team_id, list);
    }
    if (p.small_team_id) {
      const list = profilesBySmallTeam.get(p.small_team_id) || [];
      list.push(p);
      profilesBySmallTeam.set(p.small_team_id, list);
    }
  });

  // Derive team → BU mapping from the team leader's business_unit_id
  const teamsByBU = new Map<string, Team[]>();
  teams.forEach(t => {
    // Find the BU via leader's profile, or via any member's business_unit_id
    let buId: string | null = null;
    if (t.leader_id) {
      const leader = profilesById.get(t.leader_id);
      if (leader?.business_unit_id) buId = leader.business_unit_id;
    }
    if (!buId) {
      // Fallback: use any member's business_unit_id
      const members = profilesByTeam.get(t.id) || [];
      const memberWithBU = members.find(m => m.business_unit_id);
      if (memberWithBU) buId = memberWithBU.business_unit_id;
    }
    if (buId) {
      const list = teamsByBU.get(buId) || [];
      list.push(t);
      teamsByBU.set(buId, list);
    }
  });

  // Identify which teams are "small teams" (referenced by profiles.small_team_id)
  const smallTeamIds = new Set<string>();
  profiles.forEach(p => {
    if (p.small_team_id) smallTeamIds.add(p.small_team_id);
  });

  return businessUnits.map(bu => {
    const buManager = bu.manager_id ? profilesById.get(bu.manager_id) : null;
    const buTeams = teamsByBU.get(bu.id) || [];
    // Filter to "big teams" only (teams that are not small teams)
    const bigTeams = buTeams.filter(t => !smallTeamIds.has(t.id));

    const teamNodes: HierarchyNode[] = bigTeams.map(team => {
      const teamMembers = profilesByTeam.get(team.id) || [];
      const leader = team.leader_id ? profilesById.get(team.leader_id) : null;

      // Find small teams under this big team (teams referenced by members of this big team)
      const memberSmallTeamIds = new Set<string>();
      teamMembers.forEach(m => {
        if (m.small_team_id) memberSmallTeamIds.add(m.small_team_id);
      });

      const smallTeamNodes: HierarchyNode[] = [];
      memberSmallTeamIds.forEach(stId => {
        const stTeam = teams.find(t => t.id === stId);
        if (!stTeam) return;

        const stMembers = profilesBySmallTeam.get(stId) || [];
        // Find the lead (senior_agent or coach)
        const leads = stMembers.filter(m => 
          m.role === 'senior_agent' || m.role === 'coach'
        );
        const agents = stMembers.filter(m => 
          m.role !== 'senior_agent' && m.role !== 'coach' && 
          m.id !== team.leader_id
        );

        const agentNodes: HierarchyNode[] = agents.map(a => ({
          id: `agent-${a.id}`,
          label: formatLabel(a),
          role: a.role || 'agent',
          icon: getRoleIcon(a.role),
        }));

        const leadNodes: HierarchyNode[] = leads.map(l => ({
          id: `lead-${l.id}`,
          label: formatLabel(l),
          role: l.role || 'senior_agent',
          icon: getRoleIcon(l.role),
          expanded: true,
          children: agentNodes,
          count: agentNodes.length,
        }));

        smallTeamNodes.push({
          id: `st-${stId}`,
          label: stTeam.name,
          role: 'department',
          icon: <Users className="h-4 w-4" />,
          expanded: true,
          children: leadNodes.length > 0 ? leadNodes : agentNodes,
          count: stMembers.length,
        });
      });

      // Independent agents: in the big team, no small team, not TL, not BLM
      const independentAgents = teamMembers.filter(m => 
        !m.small_team_id && 
        m.id !== team.leader_id &&
        m.role !== 'business_line_manager' &&
        m.role !== 'team_leader'
      );

      const independentNodes: HierarchyNode[] = independentAgents.length > 0 ? [{
        id: `ind-${team.id}`,
        label: 'Independent Agents',
        role: 'department',
        icon: <Users className="h-4 w-4" />,
        expanded: true,
        children: independentAgents.map(a => ({
          id: `agent-${a.id}`,
          label: formatLabel(a),
          role: a.role || 'agent',
          icon: getRoleIcon(a.role),
        })),
        count: independentAgents.length,
      }] : [];

      const leaderChildren = [...smallTeamNodes, ...independentNodes];
      
      const leaderNode: HierarchyNode | null = leader ? {
        id: `tl-${leader.id}`,
        label: formatLabel(leader),
        role: leader.role || 'team_leader',
        icon: getRoleIcon(leader.role),
        expanded: true,
        children: leaderChildren,
        count: teamMembers.length - 1,
      } : null;

      return {
        id: `team-${team.id}`,
        label: team.name,
        role: 'department',
        icon: <Users className="h-4 w-4" />,
        expanded: true,
        children: leaderNode ? [leaderNode] : leaderChildren,
        count: teamMembers.length,
      };
    });

    return {
      id: `bu-${bu.id}`,
      label: buManager ? `${bu.name} (${formatLabel(buManager)})` : bu.name,
      role: 'business_line_manager',
      icon: <Building className="h-4 w-4" />,
      expanded: true,
      children: teamNodes.length > 0 ? teamNodes : undefined,
      count: teamNodes.reduce((sum, t) => sum + (t.count || 0), 0),
    };
  });
}

export function LiveHierarchyTree() {
  const [hierarchy, setHierarchy] = useState<HierarchyNode[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchHierarchy = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [buRes, teamsRes, profilesRes, rolesRes] = await Promise.all([
        supabase.from('business_units').select('id, name, manager_id'),
        supabase.from('teams').select('id, name, leader_id'),
        supabase.from('profiles').select('id, user_id, name, crm_name, team_id, small_team_id, business_unit_id, is_active'),
        supabase.from('user_roles').select('user_id, role'),
      ]);

      if (buRes.error) throw buRes.error;
      if (teamsRes.error) throw teamsRes.error;
      if (profilesRes.error) throw profilesRes.error;
      if (rolesRes.error) throw rolesRes.error;

      // Build a role lookup by user_id
      const roleMap = new Map<string, string>();
      (rolesRes.data || []).forEach((r: any) => {
        roleMap.set(r.user_id, r.role);
      });

      const mappedProfiles: Profile[] = (profilesRes.data || []).map((p: any) => ({
        id: p.user_id || p.id,
        name: p.name,
        crm_name: p.crm_name,
        team_id: p.team_id,
        small_team_id: p.small_team_id,
        business_unit_id: p.business_unit_id,
        is_active: p.is_active ?? true,
        role: roleMap.get(p.user_id || p.id) || null,
      }));

      const tree = buildTree(
        buRes.data || [],
        teamsRes.data || [],
        mappedProfiles
      );

      setHierarchy(tree);
    } catch (err: any) {
      console.error('Failed to fetch hierarchy:', err);
      setError(err.message || 'Failed to load hierarchy');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHierarchy();
  }, [fetchHierarchy]);

  const toggleNode = (targetId: string) => {
    const updateNode = (nodes: HierarchyNode[]): HierarchyNode[] => {
      return nodes.map((node) => {
        if (node.id === targetId) {
          return { ...node, expanded: !node.expanded };
        }
        if (node.children) {
          return { ...node, children: updateNode(node.children) };
        }
        return node;
      });
    };
    setHierarchy(updateNode(hierarchy));
  };

  const expandAll = () => {
    const expand = (nodes: HierarchyNode[]): HierarchyNode[] =>
      nodes.map((node) => ({
        ...node,
        expanded: true,
        children: node.children ? expand(node.children) : undefined,
      }));
    setHierarchy(expand(hierarchy));
  };

  const collapseAll = () => {
    const collapse = (nodes: HierarchyNode[]): HierarchyNode[] =>
      nodes.map((node) => ({
        ...node,
        expanded: false,
        children: node.children ? collapse(node.children) : undefined,
      }));
    setHierarchy(collapse(hierarchy));
  };

  if (isLoading) {
    return (
      <div className="space-y-3 p-4">
        {[1, 2, 3, 4, 5].map(i => (
          <div key={i} className="flex items-center gap-3" style={{ paddingLeft: `${(i % 3) * 24}px` }}>
            <Skeleton className="h-5 w-5 rounded" />
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-5 w-16 rounded-full ml-auto" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          {error}
          <Button variant="link" size="sm" onClick={fetchHierarchy} className="ml-2">
            Retry
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  if (hierarchy.length === 0) {
    return (
      <div className="text-center text-muted-foreground py-8">
        No organization data found. Add business units and teams to see the live hierarchy.
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-end gap-2 mb-3">
        <Button variant="outline" size="sm" onClick={expandAll}>Expand All</Button>
        <Button variant="outline" size="sm" onClick={collapseAll}>Collapse All</Button>
      </div>
      <div className="border rounded-lg p-4 bg-card">
        {hierarchy.map((node) => (
          <TreeNode key={node.id} node={node} level={0} onToggle={toggleNode} />
        ))}
      </div>
    </div>
  );
}
