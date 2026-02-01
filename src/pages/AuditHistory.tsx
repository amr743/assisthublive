import { History, Search, Filter, Download } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function AuditHistory() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Audit History</h1>
          <p className="text-muted-foreground">System audit logs and activity history</p>
        </div>
        <Button variant="outline">
          <Download className="mr-2 h-4 w-4" />
          Export Logs
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Search & Filter</CardTitle>
          <CardDescription>Find specific audit entries</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search audit logs..." className="pl-10" />
            </div>
            <Button variant="outline">
              <Filter className="mr-2 h-4 w-4" />
              Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent Activity</CardTitle>
          <CardDescription>Latest system events and changes</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-start gap-4 p-4 border rounded-lg">
              <History className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div className="flex-1">
                <p className="font-medium">User role updated</p>
                <p className="text-sm text-muted-foreground">John Doe was promoted to Senior Agent</p>
                <p className="text-xs text-muted-foreground mt-1">Today at 2:34 PM • By Admin</p>
              </div>
            </div>
            <div className="flex items-start gap-4 p-4 border rounded-lg">
              <History className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div className="flex-1">
                <p className="font-medium">System settings changed</p>
                <p className="text-sm text-muted-foreground">Call recording settings updated</p>
                <p className="text-xs text-muted-foreground mt-1">Today at 1:15 PM • By System Admin</p>
              </div>
            </div>
            <p className="text-muted-foreground text-center py-4">
              Complete audit history will be displayed here
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
