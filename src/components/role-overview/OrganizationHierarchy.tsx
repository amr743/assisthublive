import { useState } from 'react';
import { Users, User, Building, GraduationCap, Shield, BarChart } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LiveHierarchyTree } from './LiveHierarchyTree';
import { HierarchyNode, TreeNode, roleColors } from './HierarchyTreeNode';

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

export function OrganizationHierarchy() {
  const [templateHierarchy, setTemplateHierarchy] = useState<HierarchyNode[]>(defaultHierarchy);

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
    setTemplateHierarchy(updateNode(templateHierarchy));
  };

  const expandAll = () => {
    const expand = (nodes: HierarchyNode[]): HierarchyNode[] =>
      nodes.map((node) => ({
        ...node, expanded: true,
        children: node.children ? expand(node.children) : undefined,
      }));
    setTemplateHierarchy(expand(templateHierarchy));
  };

  const collapseAll = () => {
    const collapse = (nodes: HierarchyNode[]): HierarchyNode[] =>
      nodes.map((node) => ({
        ...node, expanded: false,
        children: node.children ? collapse(node.children) : undefined,
      }));
    setTemplateHierarchy(collapse(templateHierarchy));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Organization Hierarchy</CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="live" className="w-full">
          <TabsList className="mb-4">
            <TabsTrigger value="live">Live Hierarchy</TabsTrigger>
            <TabsTrigger value="template">Template</TabsTrigger>
          </TabsList>

          <TabsContent value="live">
            <LiveHierarchyTree />
          </TabsContent>

          <TabsContent value="template">
            <div className="flex justify-end gap-2 mb-3">
              <Button variant="outline" size="sm" onClick={expandAll}>Expand All</Button>
              <Button variant="outline" size="sm" onClick={collapseAll}>Collapse All</Button>
            </div>
            <div className="border rounded-lg p-4 bg-card">
              {templateHierarchy.map((node) => (
                <TreeNode key={node.id} node={node} level={0} onToggle={toggleNode} />
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
