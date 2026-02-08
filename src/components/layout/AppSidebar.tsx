import { 
  Home, 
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
  Shield,
  Contact,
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
import { StatusSelector } from '@/components/dashboard/StatusSelector';
import logo51Talk from '@/assets/51talk-logo.jpg';
import { useTranslation } from '@/hooks/useTranslation';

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

// Map nav slugs to translation keys
const navTranslationKeys: Record<string, string> = {
  'dashboard': 'nav.home',
  'start-live-call': 'nav.startLiveCall',
  'my-customers': 'nav.myCustomers',
  'monitor': 'nav.monitor',
  'metrics-dashboard': 'nav.metricsDashboard',
  'web-rater': 'nav.webRater',
  'coaching-hub': 'nav.coachingHub',
  'tickets': 'nav.tickets',
  'audit-history': 'nav.auditHistory',
  'customer-feedback': 'nav.customerFeedback',
  'knowledge-base': 'nav.knowledgeBase',
  '51talk-assist': 'nav.51talkAssist',
  'admin-dashboard': 'nav.adminDashboard',
  'role-overview': 'nav.roleOverview',
  'planner': 'nav.planner',
  'system-settings': 'nav.systemSettings',
  'sharepoint-database': 'nav.sharepointDatabase',
};

// Define tab access permissions based on role
const tabPermissions: Record<string, AppRole[]> = {
  'start-live-call': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'my-customers': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'monitor': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'quality'],
  'metrics-dashboard': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'realtime_analyst', 'reporting_team', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'web-rater': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'realtime_analyst', 'reporting_team', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'coaching-hub': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'tickets': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'audit-history': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'quality'],
  'customer-feedback': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'reporting_team', 'lnd_management', 'trainer', 'quality'],
  'knowledge-base': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  '51talk-assist': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'role-overview': ['admin', 'business_line_manager', 'operation_manager', 'team_leader'],
  'admin-dashboard': ['admin'],
  'planner': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'realtime_analyst', 'reporting_team', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'system-settings': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'realtime_analyst', 'reporting_team', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'sharepoint-database': ['admin'],
};

interface NavItem {
  title: string;
  url: string;
  icon: React.ElementType;
  slug: string;
  dynamicTitle?: (role: AppRole) => string;
}

const mainNavItems: NavItem[] = [
  { title: 'Home', url: '/', icon: Home, slug: 'dashboard' },
  { title: 'Start Live Call', url: '/start-live-call', icon: PhoneCall, slug: 'start-live-call' },
  { title: 'My Customers', url: '/my-customers', icon: Contact, slug: 'my-customers' },
  { title: 'Monitor', url: '/monitor', icon: Monitor, slug: 'monitor' },
  { title: 'Metrics Dashboard', url: '/metrics-dashboard', icon: BarChart3, slug: 'metrics-dashboard' },
  { title: 'Web Rater', url: '/web-rater', icon: Star, slug: 'web-rater' },
  { title: 'Coaching Hub', url: '/coaching-hub', icon: Heart, slug: 'coaching-hub' },
  { 
    title: 'Tickets', 
    url: '/tickets', 
    icon: Ticket, 
    slug: 'tickets',
    dynamicTitle: (role) => ['agent', 'trainee'].includes(role) ? 'My Requests' : 'Tickets'
  },
];

const toolsNavItems: NavItem[] = [
  { title: 'Audit History', url: '/audit-history', icon: History, slug: 'audit-history' },
  { title: 'Customer Feedback', url: '/customer-feedback', icon: MessageSquare, slug: 'customer-feedback' },
  { title: 'Knowledge Base', url: '/knowledge-base', icon: BookOpen, slug: 'knowledge-base' },
  { title: '51Talk Assist', url: '/51talk-assist', icon: Bot, slug: '51talk-assist' },
];

const managementNavItems: NavItem[] = [
  { title: 'Admin Dashboard', url: '/admin', icon: Shield, slug: 'admin-dashboard' },
  { title: 'Role Overview', url: '/role-overview', icon: Users, slug: 'role-overview' },
  { 
    title: 'Planner', 
    url: '/planner', 
    icon: Calendar, 
    slug: 'planner',
    dynamicTitle: (role) => ['agent', 'trainee'].includes(role) ? 'My Daily Workflow' : 'Planner'
  },
  { title: 'System Settings', url: '/system-settings', icon: Settings, slug: 'system-settings' },
  { title: 'SharePoint Database', url: '/sharepoint-database', icon: Database, slug: 'sharepoint-database' },
];

export function AppSidebar() {
  const { profile, role, signOut } = useAuth();
  const { state } = useSidebar();
  const collapsed = state === 'collapsed';
  const { t } = useTranslation();

  const hasAccess = (slug: string) => {
    if (slug === 'dashboard') return true;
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
      {items.map((item) => {
        const translationKey = navTranslationKeys[item.slug];
        const dynamicKeys: Record<string, string> = {
          'tickets': role && ['agent', 'trainee'].includes(role) ? 'nav.myRequests' : 'nav.tickets',
          'planner': role && ['agent', 'trainee'].includes(role) ? 'nav.myDailyWorkflow' : 'nav.planner',
        };
        const finalKey = dynamicKeys[item.slug] || translationKey;
        const displayTitle = finalKey ? t(finalKey, item.dynamicTitle ? item.dynamicTitle(role) : item.title) : (item.dynamicTitle ? item.dynamicTitle(role) : item.title);
        return (
          <SidebarMenuItem key={item.title}>
            <SidebarMenuButton asChild>
              <NavLink 
                to={item.url} 
                end={item.url === '/'} 
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sidebar-foreground/90 hover:bg-sidebar-accent hover:text-sidebar-foreground transition-all duration-200"
                activeClassName="bg-sidebar-primary text-sidebar-primary-foreground font-semibold shadow-sm"
              >
                <item.icon className="h-4 w-4 flex-shrink-0" />
                {!collapsed && <span className="truncate">{displayTitle}</span>}
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );

  return (
    <Sidebar className="border-r border-sidebar-border">
      <SidebarHeader className="p-4 border-b border-sidebar-border/50">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl overflow-hidden bg-white shadow-sm">
            <img src={logo51Talk} alt="51Talk" className="h-full w-full object-cover" />
          </div>
          {!collapsed && (
            <div>
              <h1 className="text-lg font-bold text-sidebar-foreground">51Talk Assist Hub</h1>
              <p className="text-xs text-sidebar-foreground/70">Quality Operations</p>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2">
        {filteredMainNav.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-sidebar-foreground/60 text-xs font-semibold uppercase tracking-wider px-3">
              Main
            </SidebarGroupLabel>
            <SidebarGroupContent>
              {renderNavItems(filteredMainNav)}
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {filteredToolsNav.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-sidebar-foreground/60 text-xs font-semibold uppercase tracking-wider px-3">
              Tools
            </SidebarGroupLabel>
            <SidebarGroupContent>
              {renderNavItems(filteredToolsNav)}
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {filteredManagementNav.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-sidebar-foreground/60 text-xs font-semibold uppercase tracking-wider px-3">
              Management
            </SidebarGroupLabel>
            <SidebarGroupContent>
              {renderNavItems(filteredManagementNav)}
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className="p-3 border-t border-sidebar-border/50">
        <div className="flex flex-col gap-2">
          {/* Status Selector - moved from header */}
          {!collapsed && (
            <div className="px-2">
              <StatusSelector />
            </div>
          )}
          
          {/* User Profile with Sign Out */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-3 w-full p-2.5 rounded-lg hover:bg-sidebar-accent transition-all duration-200">
                <Avatar className="h-9 w-9 ring-2 ring-sidebar-primary/20">
                  <AvatarFallback className="bg-sidebar-primary text-sidebar-primary-foreground text-sm font-semibold">
                    {userInitials}
                  </AvatarFallback>
                </Avatar>
                {!collapsed && (
                  <div className="flex-1 text-left min-w-0">
                    <p className="text-sm font-medium text-sidebar-foreground truncate">{profile?.name || 'User'}</p>
                    <p className="text-xs text-sidebar-foreground/70 truncate">{roleLabels[role]}</p>
                  </div>
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onClick={handleSignOut} className="text-destructive focus:text-destructive">
                <LogOut className="mr-2 h-4 w-4" />
                Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
