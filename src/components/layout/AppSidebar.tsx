import { 
  LayoutDashboard, 
  PhoneCall,
  Monitor,
  BarChart3, 
  Star,
  Heart,
  Ticket,
  History,
  MessageSquare,
  BookOpen,
  Bot,
  Users,
  Calendar,
  Settings, 
  Database,
  LogOut,
} from 'lucide-react';
import { NavLink } from '@/components/NavLink';
import { useAuth, AppRole } from '@/contexts/AuthContext';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from '@/components/ui/sidebar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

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

// Define tab access permissions based on role
const tabPermissions: Record<string, AppRole[]> = {
  'start-live-call': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'monitor': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'realtime_analyst', 'lnd_management', 'trainer', 'quality'],
  'metrics-dashboard': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'senior_agent', 'coach', 'realtime_analyst', 'reporting_team', 'lnd_management', 'trainer', 'quality'],
  'web-rater': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'coach', 'lnd_management', 'trainer', 'quality'],
  'coaching-hub': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'tickets': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'quality'],
  'audit-history': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'coach', 'realtime_analyst', 'reporting_team', 'lnd_management', 'trainer', 'quality'],
  'customer-feedback': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'senior_agent', 'coach', 'reporting_team', 'lnd_management', 'trainer', 'quality'],
  'knowledge-base': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'realtime_analyst', 'reporting_team', 'lnd_management', 'trainer', 'trainee', 'quality'],
  '51talk-assist': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'role-overview': ['admin', 'business_line_manager', 'operation_manager'],
  'planner': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'realtime_analyst', 'reporting_team', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'system-settings': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'coach', 'lnd_management', 'trainer', 'quality'],
  'sharepoint-database': ['admin', 'trainer', 'quality', 'reporting_team'],
};

interface NavItem {
  title: string;
  url: string;
  icon: React.ElementType;
  slug: string;
}

const mainNavItems: NavItem[] = [
  { title: 'Dashboard', url: '/', icon: LayoutDashboard, slug: 'dashboard' },
  { title: 'Start Live Call', url: '/start-live-call', icon: PhoneCall, slug: 'start-live-call' },
  { title: 'Monitor', url: '/monitor', icon: Monitor, slug: 'monitor' },
  { title: 'Metrics Dashboard', url: '/metrics-dashboard', icon: BarChart3, slug: 'metrics-dashboard' },
  { title: 'Web Rater', url: '/web-rater', icon: Star, slug: 'web-rater' },
  { title: 'Coaching Hub', url: '/coaching-hub', icon: Heart, slug: 'coaching-hub' },
  { title: 'Tickets', url: '/tickets', icon: Ticket, slug: 'tickets' },
];

const toolsNavItems: NavItem[] = [
  { title: 'Audit History', url: '/audit-history', icon: History, slug: 'audit-history' },
  { title: 'Customer Feedback', url: '/customer-feedback', icon: MessageSquare, slug: 'customer-feedback' },
  { title: 'Knowledge Base', url: '/knowledge-base', icon: BookOpen, slug: 'knowledge-base' },
  { title: '51Talk Assist', url: '/51talk-assist', icon: Bot, slug: '51talk-assist' },
];

const managementNavItems: NavItem[] = [
  { title: 'Role Overview', url: '/role-overview', icon: Users, slug: 'role-overview' },
  { title: 'Planner', url: '/planner', icon: Calendar, slug: 'planner' },
  { title: 'System Settings', url: '/system-settings', icon: Settings, slug: 'system-settings' },
  { title: 'SharePoint Database', url: '/sharepoint-database', icon: Database, slug: 'sharepoint-database' },
];

export function AppSidebar() {
  const { profile, role, signOut } = useAuth();
  const { state } = useSidebar();
  const collapsed = state === 'collapsed';

  const hasAccess = (slug: string) => {
    if (slug === 'dashboard') return true; // Dashboard always accessible
    const allowedRoles = tabPermissions[slug];
    return allowedRoles ? allowedRoles.includes(role) : false;
  };

  const filteredMainNav = mainNavItems.filter(item => hasAccess(item.slug));
  const filteredToolsNav = toolsNavItems.filter(item => hasAccess(item.slug));
  const filteredManagementNav = managementNavItems.filter(item => hasAccess(item.slug));

  const handleSignOut = async () => {
    await signOut();
  };

  const userInitials = profile?.name
    ?.split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase() || '?';

  const renderNavItems = (items: NavItem[]) => (
    <SidebarMenu>
      {items.map((item) => (
        <SidebarMenuItem key={item.title}>
          <SidebarMenuButton asChild>
            <NavLink 
              to={item.url} 
              end={item.url === '/'} 
              className="flex items-center gap-3 px-3 py-2 rounded-md text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground transition-colors"
              activeClassName="bg-sidebar-accent text-sidebar-foreground font-medium"
            >
              <item.icon className="h-4 w-4" />
              {!collapsed && <span>{item.title}</span>}
            </NavLink>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );

  return (
    <Sidebar className="border-r border-sidebar-border">
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sidebar-primary">
            <PhoneCall className="h-5 w-5 text-sidebar-primary-foreground" />
          </div>
          {!collapsed && (
            <div>
              <h1 className="text-lg font-semibold text-sidebar-foreground">CallCenter AI</h1>
              <p className="text-xs text-sidebar-foreground/60">Operations Hub</p>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        {filteredMainNav.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-sidebar-foreground/60">Main</SidebarGroupLabel>
            <SidebarGroupContent>
              {renderNavItems(filteredMainNav)}
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {filteredToolsNav.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-sidebar-foreground/60">Tools</SidebarGroupLabel>
            <SidebarGroupContent>
              {renderNavItems(filteredToolsNav)}
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {filteredManagementNav.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-sidebar-foreground/60">Management</SidebarGroupLabel>
            <SidebarGroupContent>
              {renderNavItems(filteredManagementNav)}
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className="p-4 border-t border-sidebar-border">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-3 w-full p-2 rounded-md hover:bg-sidebar-accent transition-colors">
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground text-xs">
                  {userInitials}
                </AvatarFallback>
              </Avatar>
              {!collapsed && (
                <div className="flex-1 text-left">
                  <p className="text-sm font-medium text-sidebar-foreground">{profile?.name || 'User'}</p>
                  <p className="text-xs text-sidebar-foreground/60">{roleLabels[role]}</p>
                </div>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onClick={handleSignOut} className="text-destructive">
              <LogOut className="mr-2 h-4 w-4" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
