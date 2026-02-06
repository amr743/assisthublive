import { useState, useEffect } from 'react';
import { Key, UserPlus, RefreshCw, ShieldOff, History, FileSpreadsheet, Shield, Upload, KeyRound } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { CreateCredentialForm } from './CreateCredentialForm';
import { PasswordResetPanel } from './PasswordResetPanel';
import { CredentialLogsViewer } from './CredentialLogsViewer';
import { AccessControlPanel } from './AccessControlPanel';
import { BulkCredentialImport } from './BulkCredentialImport';
import { PasswordResetRequestsPanel } from './PasswordResetRequestsPanel';
import { useActionAccess, ActionCodes } from '@/hooks/useActionAccess';
import { supabase } from '@/integrations/supabase/client';

export function CredentialsOperatingSystem() {
  const [activeTab, setActiveTab] = useState('create');
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  
  const { canDo, loading: permissionsLoading } = useActionAccess([
    ActionCodes.CREDENTIALS_CREATE,
    ActionCodes.CREDENTIALS_RESET_PASSWORD,
    ActionCodes.CREDENTIALS_REVOKE,
    ActionCodes.CREDENTIALS_REACTIVATE,
    ActionCodes.CREDENTIALS_VIEW_LOGS,
    ActionCodes.CREDENTIALS_BULK_CREATE,
    ActionCodes.CREDENTIALS_APPROVE_RESET,
  ]);

  // Fetch pending requests count
  useEffect(() => {
    const fetchPendingCount = async () => {
      const { count } = await supabase
        .from('password_reset_requests')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending');
      
      setPendingRequestsCount(count || 0);
    };

    fetchPendingCount();

    // Subscribe to changes
    const channel = supabase
      .channel('password_reset_requests_changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'password_reset_requests' },
        () => fetchPendingCount()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const hasAnyPermission = canDo(ActionCodes.CREDENTIALS_CREATE) || 
    canDo(ActionCodes.CREDENTIALS_RESET_PASSWORD) ||
    canDo(ActionCodes.CREDENTIALS_REVOKE) ||
    canDo(ActionCodes.CREDENTIALS_VIEW_LOGS);

  if (permissionsLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!hasAnyPermission) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Shield className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">Access Restricted</h3>
          <p className="text-muted-foreground">
            You don't have permission to access the Credentials Management system.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-lg bg-primary/10">
          <Key className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h2 className="text-2xl font-bold">Credentials Management</h2>
          <p className="text-muted-foreground">
            Manage user access credentials for @assisthub.live domain
          </p>
        </div>
        <Badge variant="secondary" className="ml-auto">
          @assisthub.live
        </Badge>
      </div>

      {/* Domain Notice */}
      <Alert>
        <Shield className="h-4 w-4" />
        <AlertTitle>System Domain: @assisthub.live</AlertTitle>
        <AlertDescription>
          All user credentials are generated with the @assisthub.live domain. 
          System emails are auto-generated from CRM names (e.g., EGLP-johndoe → johndoe@assisthub.live).
          Personal Gmail addresses can be added for notifications only. Users must change their password on first login.
        </AlertDescription>
      </Alert>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-6">
          {canDo(ActionCodes.CREDENTIALS_CREATE) && (
            <TabsTrigger value="create" className="flex items-center gap-2">
              <UserPlus className="h-4 w-4" />
              Create
            </TabsTrigger>
          )}
          {(canDo(ActionCodes.CREDENTIALS_CREATE) || canDo(ActionCodes.CREDENTIALS_BULK_CREATE)) && (
            <TabsTrigger value="bulk" className="flex items-center gap-2">
              <Upload className="h-4 w-4" />
              Bulk Import
            </TabsTrigger>
          )}
          {canDo(ActionCodes.CREDENTIALS_RESET_PASSWORD) && (
            <TabsTrigger value="reset" className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4" />
              Password Reset
            </TabsTrigger>
          )}
          {(canDo(ActionCodes.CREDENTIALS_APPROVE_RESET) || canDo(ActionCodes.CREDENTIALS_RESET_PASSWORD)) && (
            <TabsTrigger value="requests" className="flex items-center gap-2">
              <KeyRound className="h-4 w-4" />
              Requests
              {pendingRequestsCount > 0 && (
                <Badge variant="destructive" className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                  {pendingRequestsCount}
                </Badge>
              )}
            </TabsTrigger>
          )}
          {(canDo(ActionCodes.CREDENTIALS_REVOKE) || canDo(ActionCodes.CREDENTIALS_REACTIVATE)) && (
            <TabsTrigger value="access" className="flex items-center gap-2">
              <ShieldOff className="h-4 w-4" />
              Access Control
            </TabsTrigger>
          )}
          {canDo(ActionCodes.CREDENTIALS_VIEW_LOGS) && (
            <TabsTrigger value="logs" className="flex items-center gap-2">
              <History className="h-4 w-4" />
              Logs
            </TabsTrigger>
          )}
        </TabsList>

        {canDo(ActionCodes.CREDENTIALS_CREATE) && (
          <TabsContent value="create">
            <CreateCredentialForm />
          </TabsContent>
        )}

        {(canDo(ActionCodes.CREDENTIALS_CREATE) || canDo(ActionCodes.CREDENTIALS_BULK_CREATE)) && (
          <TabsContent value="bulk">
            <BulkCredentialImport />
          </TabsContent>
        )}

        {canDo(ActionCodes.CREDENTIALS_RESET_PASSWORD) && (
          <TabsContent value="reset">
            <PasswordResetPanel />
          </TabsContent>
        )}

        {(canDo(ActionCodes.CREDENTIALS_APPROVE_RESET) || canDo(ActionCodes.CREDENTIALS_RESET_PASSWORD)) && (
          <TabsContent value="requests">
            <PasswordResetRequestsPanel />
          </TabsContent>
        )}

        {(canDo(ActionCodes.CREDENTIALS_REVOKE) || canDo(ActionCodes.CREDENTIALS_REACTIVATE)) && (
          <TabsContent value="access">
            <AccessControlPanel />
          </TabsContent>
        )}

        {canDo(ActionCodes.CREDENTIALS_VIEW_LOGS) && (
          <TabsContent value="logs">
            <CredentialLogsViewer />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
