import { useState, useEffect } from 'react';
import { User } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';

interface Agent {
  id: string;
  user_id: string;
  name: string;
  email: string;
  crm_name: string | null;
}

interface AgentSelectorProps {
  value: string;
  onChange: (agentId: string, agentName: string, crmName: string) => void;
}

export function AgentSelector({ value, onChange }: AgentSelectorProps) {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchAgents = async () => {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, user_id, name, email, crm_name')
          .order('name');

        if (error) throw error;
        setAgents(data || []);
      } catch (error) {
        console.error('Error fetching agents:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAgents();
  }, []);

  const handleChange = (userId: string) => {
    const agent = agents.find(a => a.user_id === userId);
    onChange(userId, agent?.name || '', agent?.crm_name || '');
  };

  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-2">
        <User className="h-4 w-4" />
        Agent Being Audited
      </Label>
      <Select value={value} onValueChange={handleChange} disabled={isLoading}>
        <SelectTrigger>
          <SelectValue placeholder={isLoading ? "Loading agents..." : "Select agent"} />
        </SelectTrigger>
        <SelectContent>
          {agents.map((agent) => (
            <SelectItem key={agent.user_id} value={agent.user_id}>
              {agent.name}{agent.crm_name ? ` (${agent.crm_name})` : ''} — {agent.email}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
