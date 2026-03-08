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

export const TAB_ACCESS: Record<string, AppRole[]> = {
  dashboard: ALL_STANDARD_ROLES,
  'team-chat': ALL_STANDARD_ROLES,
  'start-live-call': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'my-customers': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  monitor: ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'quality'],
  'metrics-dashboard': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'realtime_analyst', 'reporting_team', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'web-rater': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'realtime_analyst', 'reporting_team', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'coaching-hub': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  tickets: ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'audit-history': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'quality'],
  'customer-feedback': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'reporting_team', 'lnd_management', 'trainer', 'quality'],
  'knowledge-base': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  '51talk-assist': ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'role-overview': ['admin', 'business_line_manager', 'operation_manager', 'team_leader'],
  'admin-dashboard': ['admin'],
  planner: ['admin', 'business_line_manager', 'operation_manager', 'team_leader', 'agent', 'senior_agent', 'coach', 'realtime_analyst', 'reporting_team', 'lnd_management', 'trainer', 'trainee', 'quality'],
  'system-settings': ALL_STANDARD_ROLES,
  'sharepoint-database': ['admin'],
  'intensive-unit-review': ALL_STANDARD_ROLES,
  'referral-followup-bank': ALL_STANDARD_ROLES,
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
