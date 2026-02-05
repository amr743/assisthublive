import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { GoogleAuthButton } from './GoogleAuthButton';
import { GmailSidebar } from './GmailSidebar';
import { GoogleChatSidebar } from './GoogleChatSidebar';
import { useGoogleAuth } from '@/hooks/useGoogleAuth';
import { Mail, MessageCircle, AlertCircle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

export function GoogleSidePanel() {
  const [open, setOpen] = useState(false);
  const { status, loading } = useGoogleAuth();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Mail className="h-5 w-5" />
          {status.connected && !status.expired && (
            <span className="absolute -top-1 -right-1 h-2 w-2 bg-primary rounded-full" />
          )}
        </Button>
      </SheetTrigger>
      <SheetContent className="w-[400px] sm:w-[540px] p-0 flex flex-col">
        <SheetHeader className="p-4 border-b">
          <div className="flex items-center justify-between">
            <SheetTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Google Workspace
            </SheetTitle>
            <GoogleAuthButton />
          </div>
        </SheetHeader>

        {status.expired && (
          <Alert variant="destructive" className="m-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Your Google session has expired. Please refresh your connection.
            </AlertDescription>
          </Alert>
        )}

        <Tabs defaultValue="gmail" className="flex-1 flex flex-col">
          <TabsList className="grid w-full grid-cols-2 mx-4 mt-2" style={{ width: 'calc(100% - 2rem)' }}>
            <TabsTrigger value="gmail" className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              Gmail
            </TabsTrigger>
            <TabsTrigger value="chat" className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4" />
              Chat
            </TabsTrigger>
          </TabsList>

          <TabsContent value="gmail" className="flex-1 m-0 mt-2 overflow-hidden">
            <GmailSidebar />
          </TabsContent>

          <TabsContent value="chat" className="flex-1 m-0 mt-2 overflow-hidden">
            <GoogleChatSidebar />
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
