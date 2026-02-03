import { Bell, Shield, Palette, Globe, Database } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { TroubleshootingPanel } from '@/components/settings/TroubleshootingPanel';
import { AIAccessControlPanel } from '@/components/settings/AIAccessControlPanel';
import { SystemArchitecturePanel } from '@/components/settings/SystemArchitecturePanel';
import { IntegrationFlowDashboard } from '@/components/settings/IntegrationFlowDashboard';
import { DeploymentStatusPanel } from '@/components/settings/DeploymentStatusPanel';
export default function SystemSettings() {
  const { role } = useAuth();
  
  // Data Management only visible to: Admin, BLM, Real-time Analyst, Reporting Team
  const canAccessDataManagement = ['admin', 'business_line_manager', 'realtime_analyst', 'reporting_team'].includes(role);
  
  // AI Access Control only visible to Admin
  const canAccessAIControl = role === 'admin';
  
  // System Architecture visible to: Admin, BLM, OM, TL, Quality, L&D, Reporting, RTA
  const canAccessArchitecture = ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'quality', 'lnd_management', 'reporting_team', 'realtime_analyst'].includes(role);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">System Settings</h1>
        <p className="text-muted-foreground">Configure system preferences and options</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              Notifications
            </CardTitle>
            <CardDescription>Manage notification preferences</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="email-notif">Email notifications</Label>
              <Switch id="email-notif" defaultChecked />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="push-notif">Push notifications</Label>
              <Switch id="push-notif" defaultChecked />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="sound-notif">Sound alerts</Label>
              <Switch id="sound-notif" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Security
            </CardTitle>
            <CardDescription>Security and privacy settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="2fa">Two-factor authentication</Label>
              <Switch id="2fa" />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="session">Session timeout</Label>
              <Switch id="session" defaultChecked />
            </div>
            <Button variant="outline" className="w-full">
              Change Password
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="h-5 w-5" />
              Appearance
            </CardTitle>
            <CardDescription>Customize the interface</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="dark-mode">Dark mode</Label>
              <Switch id="dark-mode" />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="compact">Compact view</Label>
              <Switch id="compact" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5" />
              Language & Region
            </CardTitle>
            <CardDescription>Localization preferences</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm">Language</span>
              <span className="text-sm text-muted-foreground">English (US)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Timezone</span>
              <span className="text-sm text-muted-foreground">UTC+8</span>
            </div>
            <Button variant="outline" className="w-full">
              Change Region
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* AI Troubleshooting Panel - Available to all users */}
      <TroubleshootingPanel />

      {/* Integration Flow Dashboard - Visible to management roles */}
      {canAccessArchitecture && <IntegrationFlowDashboard />}

      {/* Deployment Status Panel - Visible to management roles */}
      {canAccessArchitecture && <DeploymentStatusPanel />}

      {/* System Architecture Documentation - Visible to management roles */}
      {canAccessArchitecture && <SystemArchitecturePanel />}

      {/* AI Access Control - Only visible to Admin */}
      {canAccessAIControl && <AIAccessControlPanel />}

      {/* Data Management - Only visible to Admin, BLM, RTA, Reporting Team */}
      {canAccessDataManagement && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              Data Management
            </CardTitle>
            <CardDescription>Manage your data and exports</CardDescription>
          </CardHeader>
          <CardContent className="flex gap-4">
            <Button variant="outline">Export Data</Button>
            <Button variant="outline">Clear Cache</Button>
            <Button variant="destructive">Delete Account</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
