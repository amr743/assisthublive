import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Search, UserPlus, Trash2, Edit, Key, Users, Shield, Clock, Activity, MousePointerClick } from 'lucide-react';
import { format } from 'date-fns';

interface AuditLogEntry {
  id: string;
  admin_id: string;
  action_type: string;
  target_type: string;
  target_id: string | null;
  target_details: Record<string, unknown> | null;
  created_at: string;
  admin_name?: string;
}

const ACTION_CONFIG: Record<string, { label: string; icon: React.ComponentType<{ className?: string }>; color: string }> = {
  create_user_credentials: { label: 'User Created', icon: UserPlus, color: 'bg-green-500' },
  delete_user: { label: 'User Deleted', icon: Trash2, color: 'bg-red-500' },
  update_user_profile: { label: 'Profile Updated', icon: Edit, color: 'bg-blue-500' },
  update_user_password: { label: 'Password Changed', icon: Key, color: 'bg-yellow-500' },
  reset_admin_password: { label: 'Admin Password Reset', icon: Key, color: 'bg-orange-500' },
  add_team_member: { label: 'Team Member Added', icon: Users, color: 'bg-purple-500' },
  remove_team_member: { label: 'Team Member Removed', icon: Users, color: 'bg-pink-500' },
  set_team_leader: { label: 'Team Leader Assigned', icon: Shield, color: 'bg-indigo-500' },
  create_team: { label: 'Team Created', icon: Users, color: 'bg-cyan-500' },
};

interface UserActionLogEntry {
  id: string;
  user_id: string;
  action_type: string;
  action_detail: string;
  target_entity: string | null;
  target_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  user_name?: string;
}

const USER_ACTION_CONFIG: Record<string, { label: string; icon: React.ComponentType<{ className?: string }>; color: string }> = {
  button_click: { label: 'Button Click', icon: MousePointerClick, color: 'bg-blue-400' },
  form_submit: { label: 'Form Submit', icon: Edit, color: 'bg-green-500' },
  status_change: { label: 'Status Change', icon: Activity, color: 'bg-yellow-500' },
  data_change: { label: 'Data Change', icon: Edit, color: 'bg-purple-500' },
  navigation: { label: 'Navigation', icon: Activity, color: 'bg-gray-400' },
};

export function AdminActivityHistory() {
  const [activeSubTab, setActiveSubTab] = useState('admin');
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [userActionLogs, setUserActionLogs] = useState<UserActionLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [userActionsLoading, setUserActionsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('all');

  useEffect(() => {
    fetchAuditLogs();
  }, []);

  const fetchAuditLogs = async () => {
    setLoading(true);
    try {
      // Fetch audit logs
      const { data: auditData, error } = await supabase
        .from('admin_audit_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);

      if (error) {
        console.error('Error fetching audit logs:', error);
        return;
      }

      // Get admin names
      const adminIds = [...new Set(auditData?.map(log => log.admin_id) || [])];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, name')
        .in('user_id', adminIds);

      const profileMap = new Map(profiles?.map(p => [p.user_id, p.name]) || []);

      const logsWithNames = (auditData || []).map(log => ({
        ...log,
        target_details: log.target_details as Record<string, unknown> | null,
        admin_name: profileMap.get(log.admin_id) || 'Unknown Admin'
      }));

      setLogs(logsWithNames);
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredLogs = logs.filter(log => {
    const matchesSearch = searchTerm === '' || 
      log.admin_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      JSON.stringify(log.target_details).toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesFilter = filterType === 'all' || log.action_type === filterType;
    
    return matchesSearch && matchesFilter;
  });

  const getActionDetails = (log: AuditLogEntry): string => {
    const details = log.target_details || {};
    
    switch (log.action_type) {
      case 'create_user_credentials':
        return `Created ${details.employee_name || 'user'} (${details.crm_name || details.email}) as ${details.role}`;
      case 'delete_user':
        return `Deleted ${details.deleted_user_name || 'user'} (${details.deleted_user_crm || details.deleted_user_email})`;
      case 'update_user_profile':
        return `Updated profile for ${details.user_name || 'user'}`;
      case 'update_user_password':
        return details.self_service ? 'User changed their password' : `Password updated for ${details.email || 'user'}`;
      case 'reset_admin_password':
        return `Reset password for admin ${details.name || details.email}`;
      case 'add_team_member':
        return `Added ${details.member_name || 'member'} to ${details.team_name || 'team'}`;
      case 'remove_team_member':
        return `Removed ${details.member_name || 'member'} from ${details.team_name || 'team'}`;
      case 'set_team_leader':
        return `Set ${details.leader_name || 'user'} as leader of ${details.team_name || 'team'}`;
      case 'create_team':
        return `Created team: ${details.team_name || 'New Team'}`;
      default:
        return `${log.action_type} on ${log.target_type}`;
    }
  };

  const fetchUserActionLogs = async () => {
    setUserActionsLoading(true);
    try {
      const { data, error } = await supabase
        .from('user_action_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);

      if (error) {
        console.error('Error fetching user action logs:', error);
        return;
      }

      const userIds = [...new Set((data || []).map((l: any) => l.user_id))];
      const { data: profiles } = await supabase
        .from('profiles_public')
        .select('user_id, name')
        .in('user_id', userIds);

      const profileMap = new Map((profiles || []).map(p => [p.user_id, p.name]));

      setUserActionLogs((data || []).map((log: any) => ({
        ...log,
        metadata: log.metadata as Record<string, unknown> | null,
        user_name: profileMap.get(log.user_id) || 'Unknown User'
      })));
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setUserActionsLoading(false);
    }
  };

  useEffect(() => {
    if (activeSubTab === 'user-actions') {
      fetchUserActionLogs();
    }
  }, [activeSubTab]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Activity History
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs value={activeSubTab} onValueChange={setActiveSubTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="admin">Admin Actions</TabsTrigger>
            <TabsTrigger value="user-actions">All User Actions</TabsTrigger>
          </TabsList>

          <TabsContent value="admin">
            <div className="flex gap-4 mb-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search activity..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="Filter by action" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  {Object.entries(ACTION_CONFIG).map(([key, config]) => (
                    <SelectItem key={key} value={key}>{config.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <ScrollArea className="h-[500px]">
              {loading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              ) : filteredLogs.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No activity found
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredLogs.map((log) => {
                    const config = ACTION_CONFIG[log.action_type] || {
                      label: log.action_type,
                      icon: Clock,
                      color: 'bg-gray-500'
                    };
                    const Icon = config.icon;

                    return (
                      <div
                        key={log.id}
                        className="flex items-start gap-3 p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                      >
                        <div className={`p-2 rounded-full ${config.color} text-white`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">{config.label}</Badge>
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(log.created_at), 'MMM d, yyyy h:mm a')}
                            </span>
                          </div>
                          <p className="text-sm mt-1">{getActionDetails(log)}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            by {log.admin_name}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </TabsContent>

          <TabsContent value="user-actions">
            <ScrollArea className="h-[500px]">
              {userActionsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              ) : userActionLogs.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No user actions recorded yet
                </div>
              ) : (
                <div className="space-y-3">
                  {userActionLogs.map((log) => {
                    const config = USER_ACTION_CONFIG[log.action_type] || {
                      label: log.action_type,
                      icon: Activity,
                      color: 'bg-gray-500'
                    };
                    const Icon = config.icon;

                    return (
                      <div
                        key={log.id}
                        className="flex items-start gap-3 p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                      >
                        <div className={`p-2 rounded-full ${config.color} text-white`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">{config.label}</Badge>
                            {log.target_entity && (
                              <Badge variant="secondary" className="text-xs">{log.target_entity}</Badge>
                            )}
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(log.created_at), 'MMM d, yyyy h:mm a')}
                            </span>
                          </div>
                          <p className="text-sm mt-1">{log.action_detail}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            by {log.user_name}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
