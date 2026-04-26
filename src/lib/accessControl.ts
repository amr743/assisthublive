import { AppRole } from '@/contexts/AuthContext';

const ALL_STANDARD_ROLES: AppRole[] = [
  'admin',
  'business_line_manager',
  'operation_manager',
  'team_leader',
  'agent',
  'senior_agent',
  'coach',
  'realtime_analyst',
  'reporting_team',
  'lnd_management',
  'trainer',
  'trainee',
  'quality',
];

const RECRUITER_AND_UP: AppRole[] = [
  'admin', 'business_line_manager', 'operation_manager', 'team_leader',
  'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'
];

const TL_AND_UP: AppRole[] = [
  'admin', 'business_line_manager', 'operation_manager', 'team_leader'
];

const OPERATION_AND_UP: AppRole[] = [
  'admin', 'business_line_manager', 'operation_manager'
];

export const TAB_ACCESS: Record<string, AppRole[]> = {
  dashboard: ALL_STANDARD_ROLES,
  'team-chat': ALL_STANDARD_ROLES,
  'start-live-call': RECRUITER_AND_UP,
  'my-customers': RECRUITER_AND_UP,
  monitor: ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'quality'],
  'metrics-dashboard': ALL_STANDARD_ROLES,
  'web-rater': ALL_STANDARD_ROLES,
  'coaching-hub': RECRUITER_AND_UP,
  tickets: RECRUITER_AND_UP,
  'audit-history': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'quality'],
  'customer-feedback': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'reporting_team', 'lnd_management', 'trainer', 'quality'],
  'knowledge-base': RECRUITER_AND_UP,
  '51talk-assist': RECRUITER_AND_UP,
  'role-overview': TL_AND_UP,
  'admin-dashboard': ['admin'],
  planner: ALL_STANDARD_ROLES,
  'system-settings': ALL_STANDARD_ROLES,
  'sharepoint-database': ['admin'],
  'intensive-unit-review': ALL_STANDARD_ROLES,
  'referral-followup-bank': ALL_STANDARD_ROLES,
  // New recruitment modules
  clients: TL_AND_UP,
  contracts: TL_AND_UP,
  mail: RECRUITER_AND_UP,
  'teams-channels': RECRUITER_AND_UP,
  sheets: RECRUITER_AND_UP,
  whatsapp: RECRUITER_AND_UP,
  workflows: ALL_STANDARD_ROLES,
  complaints: OPERATION_AND_UP,
  finance: OPERATION_AND_UP,
};

export const ROUTE_ROLE_ACCESS: Record<string, AppRole[]> = {
  '/': TAB_ACCESS.dashboard,
  '/team-chat': TAB_ACCESS['team-chat'],
  '/start-live-call': TAB_ACCESS['start-live-call'],
  '/my-customers': TAB_ACCESS['my-customers'],
  '/customer/:id': TAB_ACCESS['my-customers'],
  '/monitor': TAB_ACCESS.monitor,
  '/metrics-dashboard': TAB_ACCESS['metrics-dashboard'],
  '/web-rater': TAB_ACCESS['web-rater'],
  '/coaching-hub': TAB_ACCESS['coaching-hub'],
  '/tickets': TAB_ACCESS.tickets,
  '/audit-history': TAB_ACCESS['audit-history'],
  '/customer-feedback': TAB_ACCESS['customer-feedback'],
  '/knowledge-base': TAB_ACCESS['knowledge-base'],
  '/51talk-assist': TAB_ACCESS['51talk-assist'],
  '/role-overview': TAB_ACCESS['role-overview'],
  '/planner': TAB_ACCESS.planner,
  '/system-settings': TAB_ACCESS['system-settings'],
  '/sharepoint-database': TAB_ACCESS['sharepoint-database'],
  '/admin': TAB_ACCESS['admin-dashboard'],
  '/intensive-unit-review': TAB_ACCESS['intensive-unit-review'],
  '/referral-followup-bank': TAB_ACCESS['referral-followup-bank'],
  '/clients': TAB_ACCESS.clients,
  '/contracts': TAB_ACCESS.contracts,
  '/mail': TAB_ACCESS.mail,
  '/teams-channels': TAB_ACCESS['teams-channels'],
  '/sheets': TAB_ACCESS.sheets,
  '/whatsapp': TAB_ACCESS.whatsapp,
  '/workflows': TAB_ACCESS.workflows,
  '/workflows/:id': TAB_ACCESS.workflows,
  '/complaints': TAB_ACCESS.complaints,
  '/finance': TAB_ACCESS.finance,
};

export const canAccessByRole = (role: AppRole, allowedRoles?: AppRole[]) => {
  if (!allowedRoles) return false;
  return allowedRoles.includes(role);
};

export const resolveAccessibleRoute = (role: AppRole, preferredRoute: string) => {
  if (canAccessByRole(role, ROUTE_ROLE_ACCESS[preferredRoute])) {
    return preferredRoute;
  }

  const routeOrder = Object.keys(ROUTE_ROLE_ACCESS).filter((route) => !route.includes(':'));
  return routeOrder.find((route) => canAccessByRole(role, ROUTE_ROLE_ACCESS[route])) || '/';
};
