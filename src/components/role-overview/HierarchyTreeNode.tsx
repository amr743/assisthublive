import { ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export interface HierarchyNode {
  id: string;
  label: string;
  role: string;
  icon: React.ReactNode;
  children?: HierarchyNode[];
  expanded?: boolean;
  count?: number;
}

export const roleColors: Record<string, string> = {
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

interface TreeNodeProps {
  node: HierarchyNode;
  level: number;
  onToggle: (id: string) => void;
}

export function TreeNode({ node, level, onToggle }: TreeNodeProps) {
  const hasChildren = node.children && node.children.length > 0;
  const isExpanded = node.expanded;

  return (
    <div className="select-none">
      <div
        className="flex items-center gap-2 p-2 rounded-md hover:bg-accent/50 cursor-pointer transition-colors"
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
            {node.count !== undefined ? `${node.role.replace(/_/g, ' ')} · ${node.count}` : node.role.replace(/_/g, ' ')}
          </Badge>
        )}

        {node.role === 'department' && node.count !== undefined && (
          <Badge variant="outline" className="ml-auto text-xs">
            {node.count}
          </Badge>
        )}
      </div>

      {hasChildren && isExpanded && (
        <div className="border-l ml-6 border-border/50">
          {node.children!.map((child) => (
            <TreeNode key={child.id} node={child} level={level + 1} onToggle={onToggle} />
          ))}
        </div>
      )}
    </div>
  );
}
