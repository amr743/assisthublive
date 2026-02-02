import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from './AppSidebar';
import { useAuth, AppRole } from '@/contexts/AuthContext';
import { Bell, FlaskConical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { UniversalSearch } from './UniversalSearch';
import { LanguageToggle } from './LanguageToggle';

interface MainLayoutProps {
  children: React.ReactNode;
}

const roleColors: Record<AppRole, string> = {
  business_line_manager: 'bg-purple-600 text-white',
  operation_manager: 'bg-blue-600 text-white',
  team_leader: 'bg-cyan-600 text-white',
  agent: 'bg-muted text-muted-foreground',
  coach: 'bg-teal-600 text-white',
  senior_agent: 'bg-slate-600 text-white',
  admin: 'bg-destructive text-destructive-foreground',
  realtime_analyst: 'bg-green-600 text-white',
  reporting_team: 'bg-indigo-600 text-white',
  lnd_management: 'bg-orange-600 text-white',
  trainer: 'bg-yellow-600 text-black',
  trainee: 'bg-amber-500 text-black',
  quality: 'bg-pink-600 text-white'
};

const roleLabels: Record<AppRole, string> = {
  business_line_manager: 'Business Line Manager',
  operation_manager: 'Operation Manager',
  team_leader: 'Team Leader',
  agent: 'Agent',
  coach: 'Coach',
  senior_agent: 'Senior Agent',
  admin: 'Admin',
  realtime_analyst: 'Real-time Analyst',
  reporting_team: 'Reporting Team',
  lnd_management: 'L&D Management',
  trainer: 'Trainer',
  trainee: 'Trainee',
  quality: 'Quality'
};

const ALL_ROLES: AppRole[] = [
  'admin',
  'business_line_manager',
  'operation_manager',
  'team_leader',
  'lnd_management',
  'trainer',
  'trainee',
  'quality',
  'coach',
  'senior_agent',
  'agent',
  'realtime_analyst',
  'reporting_team',
];

export function MainLayout({ children }: MainLayoutProps) {
  const { role, setDevRole, profile } = useAuth();

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <div className="flex-1 flex flex-col">
          <header className="h-14 border-b border-border bg-card flex items-center justify-between px-4">
            <div className="flex items-center gap-4">
              <SidebarTrigger />
              {/* Universal Search Bar */}
              <UniversalSearch />
            </div>
            <div className="flex items-center gap-3">
              {/* User's actual name from profile */}
              <span className="text-sm font-medium text-foreground hidden md:block">
                {profile?.name || 'User'}
              </span>
              
              {/* Language Toggle (EN/CN) */}
              <LanguageToggle />
              
              {/* Notification Bell */}
              <Button variant="ghost" size="icon" className="relative">
                <Bell className="h-5 w-5" />
                <span className="absolute -top-1 -right-1 h-4 w-4 bg-destructive text-destructive-foreground text-xs rounded-full flex items-center justify-center">
                  3
                </span>
              </Button>
              
              {/* Dev Role Switcher - kept for testing */}
              <div className="flex items-center gap-2 px-2 py-1 bg-amber-500/10 border border-amber-500/30 rounded-md">
                <FlaskConical className="h-4 w-4 text-amber-500" />
                <Select value={role} onValueChange={(value) => setDevRole(value as AppRole)}>
                  <SelectTrigger className="w-[180px] h-8 text-xs border-0 bg-transparent">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent className="bg-popover">
                    {ALL_ROLES.map((r) => (
                      <SelectItem key={r} value={r} className="text-xs">
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${roleColors[r].split(' ')[0]}`} />
                          {roleLabels[r]}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </header>
          <main className="flex-1 p-6 bg-background overflow-auto">
            {children}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
