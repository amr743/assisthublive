import { useState, useEffect } from 'react';
import { ChevronDown, ChevronRight, Users, User, Building, GraduationCap, Shield, BarChart } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';

interface HierarchyNode {
  id: string;
  label: string;
  role: string;
  icon: React.ReactNode;
  children?: HierarchyNode[];
  expanded?: boolean;
  count?: number;
}

const roleColors: Record<string, string> = {
  business_line_manager: 'bg-purple-600 text-white',
  operation_manager: 'bg-blue-600 text-white',
  team_leader: 'bg-cyan-600 text-white',
  agent: 'bg-muted text-muted-foreground',
  coach: 'bg-teal-600 text-white',
  senior_agent: 'bg-slate-600 text-white',
  admin: 'bg-destructive text-destructive-foreground',
  realtime_analyst: 'bg-green-600 text-white',
  reporting_team: 'bg-indigo-600 text-white',
  lnd_management: 'bg-orange-600 text-white',
  trainer: 'bg-yellow-600 text-black',
  trainee: 'bg-amber-500 text-black',
  quality: 'bg-pink-600 text-white',
};

const defaultHierarchy: HierarchyNode[] = [
  {
    id: 'blm',
    label: 'Business Line Manager',
    role: 'business_line_manager',
    icon: <Building className="h-4 w-4" />,
    expanded: true,
    children: [
      {
        id: 'operations',
        label: 'Operations',
        role: 'department',
        icon: <Users className="h-4 w-4" />,
        expanded: true,
        children: [
          {
            id: 'om',
            label: 'Operation Manager(s)',
            role: 'operation_manager',
            icon: <User className="h-4 w-4" />,
            expanded: true,
            children: [
              {
                id: 'tl',
                label: 'Team Leader(s)',
                role: 'team_leader',
                icon: <User className="h-4 w-4" />,
                expanded: true,
                children: [
                  {
                    id: 'coach',
                    label: 'Coach(es)',
                    role: 'coach',
                    icon: <User className="h-4 w-4" />,
                    children: [
                      { id: 'agent-coach', label: 'Basic Agents', role: 'agent', icon: <User className="h-4 w-4" /> }
                    ]
                  },
                  {
                    id: 'senior',
                    label: 'Senior Agent(s)',
                    role: 'senior_agent',
                    icon: <User className="h-4 w-4" />,
                    children: [
                      { id: 'agent-senior', label: 'Basic Agents', role: 'agent', icon: <User className="h-4 w-4" /> }
                    ]
                  }
                ]
              }
            ]
          }
        ]
      },
      {
        id: 'workforce',
        label: 'Workforce Management',
        role: 'department',
        icon: <BarChart className="h-4 w-4" />,
        expanded: true,
        children: [
          { id: 'admin', label: 'Admin', role: 'admin', icon: <Shield className="h-4 w-4" /> },
          { id: 'rta', label: 'Real-time Analyst', role: 'realtime_analyst', icon: <BarChart className="h-4 w-4" /> },
          { id: 'reporting', label: 'Reporting Team', role: 'reporting_team', icon: <BarChart className="h-4 w-4" /> }
        ]
      },
      {
        id: 'lnd',
        label: 'L&D (Learning & Development)',
        role: 'department',
        icon: <GraduationCap className="h-4 w-4" />,
        expanded: true,
        children: [
          { id: 'lnd-mgmt', label: 'L&D Management', role: 'lnd_management', icon: <User className="h-4 w-4" /> },
          {
            id: 'training',
            label: 'Training Management',
            role: 'department',
            icon: <GraduationCap className="h-4 w-4" />,
            children: [
              {
                id: 'trainer',
                label: 'Trainer(s)',
                role: 'trainer',
                icon: <User className="h-4 w-4" />,
                children: [
                  { id: 'trainee', label: 'Trainee(s)', role: 'trainee', icon: <User className="h-4 w-4" /> }
                ]
              }
            ]
          },
          {
            id: 'quality-mgmt',
            label: 'Quality Management',
            role: 'department',
            icon: <Shield className="h-4 w-4" />,
            children: [
              {
                id: 'quality-supervisor',
                label: 'Quality Supervisor',
                role: 'quality',
                icon: <User className="h-4 w-4" />,
                children: [
                  { id: 'quality', label: 'Quality Analyst(s)', role: 'quality', icon: <User className="h-4 w-4" /> }
                ]
              }
            ]
          }
        ]
      }
    ]
  }
];

interface TreeNodeProps {
  node: HierarchyNode;
  level: number;
  onToggle: (id: string) => void;
}

function TreeNode({ node, level, onToggle }: TreeNodeProps) {
  const hasChildren = node.children && node.children.length > 0;
  const isExpanded = node.expanded;

  return (
    <div className="select-none">
      <div
        className={`flex items-center gap-2 p-2 rounded-md hover:bg-accent/50 cursor-pointer transition-colors`}
        style={{ paddingLeft: `${level * 16 + 8}px` }}
        onClick={() => hasChildren && onToggle(node.id)}
      >
        {hasChildren ? (
          <Button variant="ghost" size="icon" className="h-5 w-5 p-0">
            {isExpanded ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4" />
            )}
          </Button>
        ) : (
          <span className="w-5" />
        )}
        
        <span className="text-muted-foreground">{node.icon}</span>
        
        <span className="font-medium">{node.label}</span>
        
        {node.role !== 'department' && (
          <Badge className={`ml-auto text-xs ${roleColors[node.role] || 'bg-muted'}`}>
            {node.count !== undefined ? node.count : node.role.replace('_', ' ')}
          </Badge>
        )}
      </div>
      
      {hasChildren && isExpanded && (
        <div className="border-l ml-6 border-border/50">
          {node.children!.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              level={level + 1}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function OrganizationHierarchy() {
  const [hierarchy, setHierarchy] = useState<HierarchyNode[]>(defaultHierarchy);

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
    const expand = (nodes: HierarchyNode[]): HierarchyNode[] => {
      return nodes.map((node) => ({
        ...node,
        expanded: true,
        children: node.children ? expand(node.children) : undefined,
      }));
    };
    setHierarchy(expand(hierarchy));
  };

  const collapseAll = () => {
    const collapse = (nodes: HierarchyNode[]): HierarchyNode[] => {
      return nodes.map((node) => ({
        ...node,
        expanded: false,
        children: node.children ? collapse(node.children) : undefined,
      }));
    };
    setHierarchy(collapse(hierarchy));
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <CardTitle>Organization Hierarchy</CardTitle>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={expandAll}>
            Expand All
          </Button>
          <Button variant="outline" size="sm" onClick={collapseAll}>
            Collapse All
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="border rounded-lg p-4 bg-card">
          {hierarchy.map((node) => (
            <TreeNode key={node.id} node={node} level={0} onToggle={toggleNode} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
