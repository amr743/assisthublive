import { 
  Home, 
  PhoneCall,
  Monitor,
  BarChart3, 
  MessageCircle,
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
  ClipboardList,
  PhoneIncoming,
  Building2,
  FileSignature,
  Mail,
  MessagesSquare,
  Sheet,
  MessageCircleMore,
  Workflow,
  AlertOctagon,
  Wallet,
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
import logo51Talk from '@/assets/logo.png';
import { useTranslation } from '@/hooks/useTranslation';
import { TAB_ACCESS, canAccessByRole } from '@/lib/accessControl';

const roleLabels: Record<AppRole, string> = {
  business_line_manager: 'Business Line Manager',
  operation_manager: 'Operation Manager',
  team_leader: 'Team Leader',
  agent: 'Recruiter',
  coach: 'Coach',
  senior_agent: 'Senior Recruiter',
  admin: 'Admin',
  realtime_analyst: 'Real-time Analyst',
  reporting_team: 'Reporting Team',
  lnd_management: 'L&D Management',
  trainer: 'Trainer',
  trainee: 'Junior Recruiter',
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
  'team-chat': 'nav.teamChat',
  'tickets': 'nav.tickets',
  'audit-history': 'nav.auditHistory',
  'customer-feedback': 'nav.customerFeedback',
  'knowledge-base': 'nav.knowledgeBase',
  '51talk-assist': 'nav.recruiterAssist',
  'admin-dashboard': 'nav.adminDashboard',
  'role-overview': 'nav.roleOverview',
  'planner': 'nav.planner',
  'system-settings': 'nav.systemSettings',
  'sharepoint-database': 'nav.sharepointDatabase',
  'intensive-unit-review': 'nav.intensiveUnitReview',
  'referral-followup-bank': 'nav.referralFollowUpBank',
  'clients': 'nav.clients',
  'contracts': 'nav.contracts',
  'mail': 'nav.mail',
  'teams-channels': 'nav.teamsChannels',
  'sheets': 'nav.sheets',
  'whatsapp': 'nav.whatsapp',
  'workflows': 'nav.workflows',
  'complaints': 'nav.complaints',
  'finance': 'nav.finance',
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
  { title: 'My Candidates', url: '/my-customers', icon: Contact, slug: 'my-customers' },
  { title: 'Interview Calendar', url: '/intensive-unit-review', icon: ClipboardList, slug: 'intensive-unit-review' },
  { title: 'Monitor', url: '/monitor', icon: Monitor, slug: 'monitor' },
  { title: 'Metrics Dashboard', url: '/metrics-dashboard', icon: BarChart3, slug: 'metrics-dashboard' },
  { title: 'Web Rater', url: '/web-rater', icon: Star, slug: 'web-rater' },
  { title: 'Referral Follow Up Bank', url: '/referral-followup-bank', icon: PhoneIncoming, slug: 'referral-followup-bank' },
  { title: 'Coaching Hub', url: '/coaching-hub', icon: Heart, slug: 'coaching-hub' },
  { 
    title: 'CRC', 
    url: '/tickets', 
    icon: Ticket, 
    slug: 'tickets',
    dynamicTitle: (role) => ['agent', 'trainee'].includes(role) ? 'My Requests' : 'CRC'
  },
];

const communicationNavItems: NavItem[] = [
  { title: 'Team Chat', url: '/team-chat', icon: MessageCircle, slug: 'team-chat' },
  { title: 'Mail', url: '/mail', icon: Mail, slug: 'mail' },
  { title: 'Teams Channels', url: '/teams-channels', icon: MessagesSquare, slug: 'teams-channels' },
  { title: 'WhatsApp', url: '/whatsapp', icon: MessageCircleMore, slug: 'whatsapp' },
  { title: 'Online Sheets', url: '/sheets', icon: Sheet, slug: 'sheets' },
];

const toolsNavItems: NavItem[] = [
  { title: 'Recruiter Assist', url: '/51talk-assist', icon: Bot, slug: '51talk-assist' },
  { title: 'Workflow Builder', url: '/workflows', icon: Workflow, slug: 'workflows' },
  { title: 'Recruiter Playbook', url: '/knowledge-base', icon: BookOpen, slug: 'knowledge-base' },
  { title: 'Candidate Feedback', url: '/customer-feedback', icon: MessageSquare, slug: 'customer-feedback' },
  { title: 'Activity Log', url: '/audit-history', icon: History, slug: 'audit-history' },
];

const businessNavItems: NavItem[] = [
  { title: 'Clients (B2B)', url: '/clients', icon: Building2, slug: 'clients' },
  { title: 'Contracts', url: '/contracts', icon: FileSignature, slug: 'contracts' },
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
  { title: 'Complaints', url: '/complaints', icon: AlertOctagon, slug: 'complaints' },
  { title: 'Finance & Payroll', url: '/finance', icon: Wallet, slug: 'finance' },
  { title: 'System Settings', url: '/system-settings', icon: Settings, slug: 'system-settings' },
  { title: 'Data Imports', url: '/sharepoint-database', icon: Database, slug: 'sharepoint-database' },
];

export function AppSidebar() {
  const { profile, role, signOut } = useAuth();
  const { state } = useSidebar();
  const collapsed = state === 'collapsed';
  const { t } = useTranslation();

  const hasAccess = (slug: string) => {
    const allowedRoles = TAB_ACCESS[slug];
    return canAccessByRole(role, allowedRoles);
  };

  const filteredMainNav = mainNavItems.filter(item => hasAccess(item.slug));
  const filteredCommunicationNav = communicationNavItems.filter(item => hasAccess(item.slug));
  const filteredToolsNav = toolsNavItems.filter(item => hasAccess(item.slug));
  const filteredBusinessNav = businessNavItems.filter(item => hasAccess(item.slug));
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
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl overflow-hidden bg-white shadow-sm">
            <img src={logo51Talk} alt="Collaborate Business" className="h-full w-full object-contain p-1" />
          </div>
          {!collapsed && (
            <div>
              <h1 className="text-lg font-bold text-sidebar-foreground">Collaborate Business</h1>
              <p className="text-xs text-sidebar-foreground/70">Recruitment Operations</p>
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

        {filteredCommunicationNav.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-sidebar-foreground/60 text-xs font-semibold uppercase tracking-wider px-3">
              Communication
            </SidebarGroupLabel>
            <SidebarGroupContent>
              {renderNavItems(filteredCommunicationNav)}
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

        {filteredBusinessNav.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel className="text-sidebar-foreground/60 text-xs font-semibold uppercase tracking-wider px-3">
              Business
            </SidebarGroupLabel>
            <SidebarGroupContent>
              {renderNavItems(filteredBusinessNav)}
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
