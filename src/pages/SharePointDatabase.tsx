import { Database, FileText, Upload, Download, Lock, Users } from 'lucide-react';
import { LeadsImporter } from '@/components/sharepoint/LeadsImporter';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';

export default function SharePointDatabase() {
  const { role } = useAuth();
  
  // Determine access level based on role
  const isAdmin = role === 'admin';
  const isTrainer = role === 'trainer';
  const isQuality = role === 'quality';
  const isReportingTeam = role === 'reporting_team';

  const getAccessBadge = () => {
    if (isAdmin) return <Badge className="bg-green-600">Full Access</Badge>;
    if (isTrainer) return <Badge className="bg-yellow-600">Knowledge Base Only</Badge>;
    if (isQuality) return <Badge className="bg-pink-600">Quality Guidelines Only</Badge>;
    if (isReportingTeam) return <Badge className="bg-indigo-600">Reports Only</Badge>;
    return <Badge>Read Only</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">SharePoint Database</h1>
          <p className="text-muted-foreground">Backend data and reports management</p>
        </div>
        <div className="flex items-center gap-2">
          {getAccessBadge()}
        </div>
      </div>

      {!isAdmin && (
        <Card className="border-blue-500/50 bg-blue-500/10">
          <CardContent className="pt-6">
            <p className="text-sm text-blue-600 dark:text-blue-400 flex items-center gap-2">
              <Lock className="h-4 w-4" />
              <strong>Limited Access:</strong> 
              {isTrainer && " You can only edit Knowledge Base articles."}
              {isQuality && " You can only edit Quality guidelines."}
              {isReportingTeam && " You can only access reports data."}
              {!isTrainer && !isQuality && !isReportingTeam && " You have read-only access to this section."}
            </p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Records</CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">45,231</div>
            <p className="text-xs text-muted-foreground">Database entries</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Reports</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">128</div>
            <p className="text-xs text-muted-foreground">Available reports</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Last Updated</CardTitle>
            <Upload className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">2h ago</div>
            <p className="text-xs text-muted-foreground">By System Admin</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Data Categories</CardTitle>
            <CardDescription>Access database sections</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center gap-3">
                <Database className="h-5 w-5 text-blue-500" />
                <span>Call Records</span>
              </div>
              {isAdmin ? (
                <Button size="sm">Manage</Button>
              ) : (
                <Button size="sm" variant="outline">View</Button>
              )}
            </div>
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-green-500" />
                <span>Knowledge Base Articles</span>
              </div>
              {(isAdmin || isTrainer) ? (
                <Button size="sm">Edit</Button>
              ) : (
                <Button size="sm" variant="outline">View</Button>
              )}
            </div>
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-pink-500" />
                <span>Quality Guidelines</span>
              </div>
              {(isAdmin || isQuality) ? (
                <Button size="sm">Edit</Button>
              ) : (
                <Button size="sm" variant="outline">View</Button>
              )}
            </div>
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5 text-indigo-500" />
                <span>Performance Reports</span>
              </div>
              {(isAdmin || isReportingTeam) ? (
                <Button size="sm">Manage</Button>
              ) : (
                <Button size="sm" variant="outline">View</Button>
              )}
            </div>
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center gap-3">
                <Users className="h-5 w-5 text-cyan-500" />
                <span>Leads Database</span>
              </div>
              {isAdmin ? (
                <Button size="sm">Manage</Button>
              ) : (
                <Button size="sm" variant="outline" disabled>
                  <Lock className="mr-1 h-3 w-3" />
                  Admin Only
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Leads Importer - Admin Only */}
        {isAdmin && <LeadsImporter />}

        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Common database operations</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button className="w-full justify-start" variant="outline" disabled={!isAdmin}>
              <Upload className="mr-2 h-4 w-4" />
              Upload Data
              {!isAdmin && <Lock className="ml-auto h-4 w-4" />}
            </Button>
            <Button className="w-full justify-start" variant="outline">
              <Download className="mr-2 h-4 w-4" />
              Export Reports
            </Button>
            <Button className="w-full justify-start" variant="outline" disabled={!isAdmin}>
              <Database className="mr-2 h-4 w-4" />
              Run SQL Query
              {!isAdmin && <Lock className="ml-auto h-4 w-4" />}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
