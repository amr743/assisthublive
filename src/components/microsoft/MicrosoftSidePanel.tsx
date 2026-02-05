import { useState } from 'react';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TeamsSidebar } from './TeamsSidebar';
import { OutlookSidebar } from './OutlookSidebar';
import { CalendarSidebar } from './CalendarSidebar';
import { MessageSquare, Mail, Calendar, X } from 'lucide-react';
import { useMicrosoftAuth } from '@/hooks/useMicrosoftAuth';
import { useOutlookMail } from '@/hooks/useOutlookMail';
import { Badge } from '@/components/ui/badge';

interface MicrosoftSidePanelProps {
  defaultTab?: 'teams' | 'outlook' | 'calendar';
  trigger?: React.ReactNode;
}

export function MicrosoftSidePanel({ defaultTab = 'teams', trigger }: MicrosoftSidePanelProps) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(defaultTab);
  const { status } = useMicrosoftAuth();
  const { unreadCount } = useOutlookMail();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        {trigger || (
          <Button variant="ghost" size="icon" className="relative">
            {activeTab === 'teams' && <MessageSquare className="h-5 w-5" />}
            {activeTab === 'outlook' && <Mail className="h-5 w-5" />}
            {activeTab === 'calendar' && <Calendar className="h-5 w-5" />}
            {status.connected && unreadCount > 0 && (
              <Badge 
                variant="destructive" 
                className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center text-xs"
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </Badge>
            )}
          </Button>
        )}
      </SheetTrigger>
      <SheetContent side="right" className="w-[400px] sm:w-[450px] p-0">
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="h-full flex flex-col">
          <div className="flex items-center justify-between px-4 py-2 border-b">
            <TabsList className="grid grid-cols-3">
              <TabsTrigger value="teams" className="gap-1">
                <MessageSquare className="h-4 w-4" />
                <span className="hidden sm:inline">Teams</span>
              </TabsTrigger>
              <TabsTrigger value="outlook" className="gap-1 relative">
                <Mail className="h-4 w-4" />
                <span className="hidden sm:inline">Outlook</span>
                {status.connected && unreadCount > 0 && (
                  <Badge 
                    variant="destructive" 
                    className="absolute -top-1 -right-1 h-4 w-4 p-0 flex items-center justify-center text-[10px]"
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="calendar" className="gap-1">
                <Calendar className="h-4 w-4" />
                <span className="hidden sm:inline">Calendar</span>
              </TabsTrigger>
            </TabsList>
            <Button variant="ghost" size="icon" onClick={() => setOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          
          <TabsContent value="teams" className="flex-1 m-0 overflow-hidden">
            <TeamsSidebar />
          </TabsContent>
          
          <TabsContent value="outlook" className="flex-1 m-0 overflow-hidden">
            <OutlookSidebar />
          </TabsContent>
          
          <TabsContent value="calendar" className="flex-1 m-0 overflow-hidden">
            <CalendarSidebar />
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
