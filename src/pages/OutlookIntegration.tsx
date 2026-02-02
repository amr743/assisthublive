import { useState } from 'react';
import { Mail, ExternalLink, AlertCircle, Settings, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export default function OutlookIntegration() {
  const [outlookUrl, setOutlookUrl] = useState('https://outlook.office.com/mail/');
  const [isConfiguring, setIsConfiguring] = useState(false);
  const [embedError, setEmbedError] = useState(false);

  const handleRefresh = () => {
    setEmbedError(false);
    // Force iframe reload
    const iframe = document.getElementById('outlook-embed') as HTMLIFrameElement;
    if (iframe) {
      iframe.src = iframe.src;
    }
  };

  const handleOpenExternal = () => {
    window.open(outlookUrl, '_blank');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
            <Mail className="h-8 w-8 text-primary" />
            Team Email
          </h1>
          <p className="text-muted-foreground mt-1">
            Microsoft Outlook integration for team communications
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleRefresh}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={() => setIsConfiguring(!isConfiguring)}>
            <Settings className="h-4 w-4 mr-2" />
            Configure
          </Button>
          <Button variant="default" size="sm" onClick={handleOpenExternal}>
            <ExternalLink className="h-4 w-4 mr-2" />
            Open in New Tab
          </Button>
        </div>
      </div>

      {isConfiguring && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Outlook Configuration</CardTitle>
            <CardDescription>
              Configure your Microsoft 365 Outlook URL for team email access
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                value={outlookUrl}
                onChange={(e) => setOutlookUrl(e.target.value)}
                placeholder="https://outlook.office.com/mail/"
                className="flex-1"
              />
              <Button onClick={() => setIsConfiguring(false)}>
                Apply
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Note: Some organizations may restrict iframe embedding. If the embed doesn't load, 
              use the "Open in New Tab" button or contact your IT administrator.
            </p>
          </CardContent>
        </Card>
      )}

      {embedError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Embedding Restricted</AlertTitle>
          <AlertDescription>
            Your organization's Microsoft 365 security settings may prevent embedding. 
            Please use the "Open in New Tab" button to access Outlook directly.
          </AlertDescription>
        </Alert>
      )}

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <div className="relative w-full" style={{ height: 'calc(100vh - 280px)', minHeight: '500px' }}>
            <iframe
              id="outlook-embed"
              src={outlookUrl}
              className="w-full h-full border-0"
              title="Microsoft Outlook"
              allow="fullscreen"
              sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-top-navigation"
              onError={() => setEmbedError(true)}
            />
            
            {/* Fallback UI when iframe cannot load */}
            <div className="absolute inset-0 bg-muted/50 backdrop-blur-sm flex flex-col items-center justify-center pointer-events-none opacity-0 hover:opacity-100 transition-opacity">
              <div className="bg-card p-6 rounded-lg shadow-lg text-center pointer-events-auto">
                <Mail className="h-12 w-12 text-primary mx-auto mb-4" />
                <h3 className="font-semibold text-lg mb-2">Can't see Outlook?</h3>
                <p className="text-muted-foreground text-sm mb-4">
                  Click below to open in a new tab
                </p>
                <Button onClick={handleOpenExternal}>
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Open Outlook
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button variant="ghost" className="w-full justify-start" onClick={() => window.open('https://outlook.office.com/mail/inbox', '_blank')}>
              <Mail className="h-4 w-4 mr-2" />
              Inbox
            </Button>
            <Button variant="ghost" className="w-full justify-start" onClick={() => window.open('https://outlook.office.com/calendar', '_blank')}>
              <Mail className="h-4 w-4 mr-2" />
              Calendar
            </Button>
            <Button variant="ghost" className="w-full justify-start" onClick={() => window.open('https://outlook.office.com/people', '_blank')}>
              <Mail className="h-4 w-4 mr-2" />
              Contacts
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Team Shortcuts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button variant="ghost" className="w-full justify-start" size="sm">
              📧 Compose Team Email
            </Button>
            <Button variant="ghost" className="w-full justify-start" size="sm">
              📅 Schedule Team Meeting
            </Button>
            <Button variant="ghost" className="w-full justify-start" size="sm">
              📋 View Shared Calendar
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Integration Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Microsoft 365</span>
                <span className="text-green-500 font-medium">Connected</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Notifications</span>
                <span className="text-yellow-500 font-medium">Pending Setup</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Calendar Sync</span>
                <span className="text-muted-foreground">Available</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
