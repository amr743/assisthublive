import { useState, useEffect } from 'react';
import { Bot, Users, Loader2, Search, ToggleLeft, ToggleRight } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

interface UserAIAccess {
  userId: string;
  name: string;
  email: string;
  crmName: string | null;
  role: string;
  aiEnabled: boolean;
  dailyLimit: number;
  requestsToday: number;
}

export function AIAccessControlPanel() {
  const [users, setUsers] = useState<UserAIAccess[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [updating, setUpdating] = useState<string | null>(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      // Fetch profiles with roles
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, name, email, crm_name')
        .order('name');

      if (profilesError) throw profilesError;

      // Fetch roles
      const { data: roles, error: rolesError } = await supabase
        .from('user_roles')
        .select('user_id, role');

      if (rolesError) throw rolesError;

      // Fetch AI settings
      const { data: aiSettings, error: aiError } = await supabase
        .from('ai_access_settings')
        .select('*');

      if (aiError) throw aiError;

      // Merge data
      const mergedUsers: UserAIAccess[] = (profiles || []).map((profile) => {
        const userRole = roles?.find(r => r.user_id === profile.user_id);
        const aiSetting = aiSettings?.find(a => a.user_id === profile.user_id);
        
        return {
          userId: profile.user_id,
          name: profile.name,
          email: profile.email,
          crmName: profile.crm_name,
          role: userRole?.role || 'agent',
          aiEnabled: aiSetting?.ai_enabled ?? true,
          dailyLimit: aiSetting?.daily_limit ?? 50,
          requestsToday: aiSetting?.requests_today ?? 0,
        };
      });

      setUsers(mergedUsers);
    } catch (error) {
      console.error('Error fetching users:', error);
      toast.error('Failed to load user data');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleAIAccess = async (userId: string, currentEnabled: boolean) => {
    setUpdating(userId);
    try {
      // Check if record exists
      const { data: existing } = await supabase
        .from('ai_access_settings')
        .select('id')
        .eq('user_id', userId)
        .single();

      if (existing) {
        // Update existing
        const { error } = await supabase
          .from('ai_access_settings')
          .update({ ai_enabled: !currentEnabled })
          .eq('user_id', userId);

        if (error) throw error;
      } else {
        // Insert new
        const { error } = await supabase
          .from('ai_access_settings')
          .insert({ user_id: userId, ai_enabled: !currentEnabled });

        if (error) throw error;
      }

      // Update local state
      setUsers(prev => prev.map(u => 
        u.userId === userId ? { ...u, aiEnabled: !currentEnabled } : u
      ));

      toast.success(`AI access ${!currentEnabled ? 'enabled' : 'disabled'} for user`);
    } catch (error) {
      console.error('Error updating AI access:', error);
      toast.error('Failed to update AI access');
    } finally {
      setUpdating(null);
    }
  };

  const updateDailyLimit = async (userId: string, newLimit: number) => {
    try {
      const { data: existing } = await supabase
        .from('ai_access_settings')
        .select('id')
        .eq('user_id', userId)
        .single();

      if (existing) {
        const { error } = await supabase
          .from('ai_access_settings')
          .update({ daily_limit: newLimit })
          .eq('user_id', userId);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('ai_access_settings')
          .insert({ user_id: userId, daily_limit: newLimit });

        if (error) throw error;
      }

      setUsers(prev => prev.map(u => 
        u.userId === userId ? { ...u, dailyLimit: newLimit } : u
      ));

      toast.success('Daily limit updated');
    } catch (error) {
      console.error('Error updating daily limit:', error);
      toast.error('Failed to update daily limit');
    }
  };

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (u.crmName?.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const enabledCount = users.filter(u => u.aiEnabled).length;
  const disabledCount = users.filter(u => !u.aiEnabled).length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bot className="h-5 w-5" />
          AI Access Control
        </CardTitle>
        <CardDescription>
          Manage AI feature access for individual users
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Summary */}
        <div className="grid grid-cols-3 gap-4 p-4 rounded-lg bg-muted/50">
          <div className="text-center">
            <div className="text-2xl font-bold">{users.length}</div>
            <p className="text-xs text-muted-foreground">Total Users</p>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-500">{enabledCount}</div>
            <p className="text-xs text-muted-foreground">AI Enabled</p>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-destructive">{disabledCount}</div>
            <p className="text-xs text-muted-foreground">AI Disabled</p>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, email, or CRM name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Table */}
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead className="text-center">Daily Limit</TableHead>
                  <TableHead className="text-center">Used Today</TableHead>
                  <TableHead className="text-center">AI Access</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No users found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUsers.map((user) => (
                    <TableRow key={user.userId}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{user.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {user.crmName || user.email}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs capitalize bg-muted px-2 py-1 rounded">
                          {user.role.replace('_', ' ')}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <Input
                          type="number"
                          min={0}
                          max={1000}
                          value={user.dailyLimit}
                          onChange={(e) => {
                            const value = parseInt(e.target.value) || 0;
                            setUsers(prev => prev.map(u => 
                              u.userId === user.userId ? { ...u, dailyLimit: value } : u
                            ));
                          }}
                          onBlur={(e) => {
                            const value = parseInt(e.target.value) || 50;
                            updateDailyLimit(user.userId, value);
                          }}
                          className="w-20 text-center mx-auto"
                        />
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={user.requestsToday >= user.dailyLimit ? 'text-destructive' : ''}>
                          {user.requestsToday}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center">
                          <Switch
                            checked={user.aiEnabled}
                            onCheckedChange={() => toggleAIAccess(user.userId, user.aiEnabled)}
                            disabled={updating === user.userId}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
