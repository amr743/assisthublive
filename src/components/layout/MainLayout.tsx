import { SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from './AppSidebar';
import { useAuth, AppRole } from '@/contexts/AuthContext';
import { UniversalSearch } from './UniversalSearch';
import { LanguageToggle } from './LanguageToggle';
import { NotificationBell } from './NotificationBell';
import { BackgroundOperationsPanel } from './BackgroundOperationsPanel';
import { CustomerProfilePanel } from '@/components/customers/CustomerProfilePanel';
import { MobileBottomNav } from './MobileBottomNav';
import { useTaskTimeAlerts } from '@/hooks/useTaskTimeAlerts';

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
const ALL_ROLES: AppRole[] = ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'lnd_management', 'trainer', 'trainee', 'quality', 'coach', 'senior_agent', 'agent', 'realtime_analyst', 'reporting_team'];
export function MainLayout({
  children
}: MainLayoutProps) {
  const {
    role,
    profile
  } = useAuth();
  useTaskTimeAlerts();
  return <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 border-b border-border bg-card flex items-center justify-between px-2 sm:px-4 gap-2">
            <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">
              <SidebarTrigger />
              {/* Universal Search Bar */}
              <div className="min-w-0 flex-1">
                <UniversalSearch />
              </div>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
              <span className="text-sm font-medium text-foreground hidden md:block max-w-[160px] truncate">
                {profile?.name || 'User'}
              </span>
              <div className="hidden sm:block">
                <LanguageToggle />
              </div>
              <NotificationBell />
            </div>
          </header>
          <main className="flex-1 p-3 sm:p-4 md:p-6 pb-20 md:pb-6 bg-background overflow-auto">
            {children}
          </main>
          <BackgroundOperationsPanel />
          <CustomerProfilePanel />
          <MobileBottomNav />
        </div>
      </div>
    </SidebarProvider>;
}