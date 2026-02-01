import { Users, Shield, UserPlus, Settings } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';

export default function RoleOverview() {
  const { role } = useAuth();
  const canCreateCredentials = role === 'admin';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Role Overview</h1>
          <p className="text-muted-foreground">User roles and permissions management</p>
        </div>
        {canCreateCredentials && (
          <Button>
            <UserPlus className="mr-2 h-4 w-4" />
            Create Credentials
          </Button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">156</div>
            <p className="text-xs text-muted-foreground">Active accounts</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Roles</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">13</div>
            <p className="text-xs text-muted-foreground">Defined roles</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <UserPlus className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">3</div>
            <p className="text-xs text-muted-foreground">Awaiting approval</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Permissions</CardTitle>
            <Settings className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">14</div>
            <p className="text-xs text-muted-foreground">Tab access rules</p>
          </CardContent>
        </Card>
      </div>

      {!canCreateCredentials && (
        <Card className="border-yellow-500/50 bg-yellow-500/10">
          <CardContent className="pt-6">
            <p className="text-sm text-yellow-600 dark:text-yellow-400">
              <strong>Note:</strong> Your role does not have permission to create user credentials. 
              Contact an administrator if you need to add new users.
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Role Hierarchy</CardTitle>
          <CardDescription>Organizational structure and reporting lines</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex items-center gap-3 p-3 border rounded-lg">
              <Badge className="bg-purple-600">Business Line Manager</Badge>
              <span className="text-sm text-muted-foreground">Level 1 - Top Management</span>
            </div>
            <div className="flex items-center gap-3 p-3 border rounded-lg ml-4">
              <Badge className="bg-blue-600">Operation Manager</Badge>
              <span className="text-sm text-muted-foreground">Level 2 - Operations</span>
            </div>
            <div className="flex items-center gap-3 p-3 border rounded-lg ml-8">
              <Badge className="bg-cyan-600">Team Leader</Badge>
              <span className="text-sm text-muted-foreground">Level 3 - Team Management</span>
            </div>
            <p className="text-muted-foreground text-center py-4">
              Complete hierarchy view will be displayed here
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
