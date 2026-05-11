import { lazy, Suspense } from 'react';
import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { CustomerProfileProvider } from '@/contexts/CustomerProfileContext';
import { TranslationProvider } from '@/hooks/useTranslation';
import { BackgroundOperationsProvider } from '@/hooks/useBackgroundOperations';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { MainLayout } from '@/components/layout/MainLayout';
import { ROUTE_ROLE_ACCESS } from '@/lib/accessControl';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const StartLiveCall = lazy(() => import('./pages/StartLiveCall'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const Auth = lazy(() => import('./pages/Auth'));
const CustomerProfile = lazy(() => import('./pages/CustomerProfile'));
const Monitor = lazy(() => import('./pages/Monitor'));
const MetricsDashboard = lazy(() => import('./pages/MetricsDashboard'));
const WebRater = lazy(() => import('./pages/WebRater'));
const CoachingHub = lazy(() => import('./pages/CoachingHub'));
const Tickets = lazy(() => import('./pages/Tickets'));
const AuditHistory = lazy(() => import('./pages/AuditHistory'));
const CustomerFeedback = lazy(() => import('./pages/CustomerFeedback'));
const KnowledgeBase = lazy(() => import('./pages/KnowledgeBase'));
const FiveTalkAssist = lazy(() => import('./pages/FiveTalkAssist'));
const RoleOverview = lazy(() => import('./pages/RoleOverview'));
const Planner = lazy(() => import('./pages/Planner'));
const SystemSettings = lazy(() => import('./pages/SystemSettings'));
const SharePointDatabase = lazy(() => import('./pages/SharePointDatabase'));
const MyCustomers = lazy(() => import('./pages/MyCustomers'));
const TeamChat = lazy(() => import('./pages/TeamChat'));
const IntensiveUnitReview = lazy(() => import('./pages/IntensiveUnitReview'));
const ReferralFollowUpBankPage = lazy(() => import('./pages/ReferralFollowUpBankPage'));
const Clients = lazy(() => import('./pages/Clients'));
const Contracts = lazy(() => import('./pages/Contracts'));
const Workflows = lazy(() => import('./pages/Workflows'));
const WorkflowDetail = lazy(() => import('./pages/WorkflowDetail'));
const Mail = lazy(() => import('./pages/Mail'));
const TeamsChannels = lazy(() => import('./pages/TeamsChannels'));
const Sheets = lazy(() => import('./pages/Sheets'));
const WhatsApp = lazy(() => import('./pages/WhatsApp'));
const WhatsAppStatus = lazy(() => import('./pages/WhatsAppStatus'));
const Complaints = lazy(() => import('./pages/Complaints'));
const Finance = lazy(() => import('./pages/Finance'));
const NotFound = lazy(() => import('./pages/NotFound'));

const queryClient = new QueryClient();

const protectedRoutes = [
  { path: '/', Page: Dashboard },
  { path: '/start-live-call', Page: StartLiveCall },
  { path: '/my-customers', Page: MyCustomers },
  { path: '/team-chat', Page: TeamChat },
  { path: '/customer/:id', Page: CustomerProfile },
  { path: '/monitor', Page: Monitor },
  { path: '/metrics-dashboard', Page: MetricsDashboard },
  { path: '/web-rater', Page: WebRater },
  { path: '/coaching-hub', Page: CoachingHub },
  { path: '/tickets', Page: Tickets },
  { path: '/audit-history', Page: AuditHistory },
  { path: '/customer-feedback', Page: CustomerFeedback },
  { path: '/knowledge-base', Page: KnowledgeBase },
  { path: '/51talk-assist', Page: FiveTalkAssist },
  { path: '/role-overview', Page: RoleOverview },
  { path: '/planner', Page: Planner },
  { path: '/system-settings', Page: SystemSettings },
  { path: '/sharepoint-database', Page: SharePointDatabase },
  { path: '/admin', Page: AdminDashboard },
  { path: '/intensive-unit-review', Page: IntensiveUnitReview },
  { path: '/referral-followup-bank', Page: ReferralFollowUpBankPage },
  { path: '/clients', Page: Clients },
  { path: '/contracts', Page: Contracts },
  { path: '/workflows', Page: Workflows },
  { path: '/workflows/:id', Page: WorkflowDetail },
  { path: '/mail', Page: Mail },
  { path: '/teams-channels', Page: TeamsChannels },
  { path: '/sheets', Page: Sheets },
  { path: '/whatsapp', Page: WhatsApp },
  { path: '/whatsapp/status', Page: WhatsAppStatus },
  { path: '/complaints', Page: Complaints },
  { path: '/finance', Page: Finance },
] as const;

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <ThemeProvider>
          <TranslationProvider>
            <CustomerProfileProvider>
            <BackgroundOperationsProvider>
              <Toaster />
              <Sonner />
              <BrowserRouter>
                <Suspense fallback={null}>
                  <Routes>
                    {protectedRoutes.map(({ path, Page }) => (
                      <Route
                        key={path}
                        path={path}
                        element={
                          <ProtectedRoute requiredRoles={ROUTE_ROLE_ACCESS[path]}>
                            <MainLayout>
                              <Page />
                            </MainLayout>
                          </ProtectedRoute>
                        }
                      />
                    ))}
                    <Route path="/auth" element={<Auth />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </BackgroundOperationsProvider>
            </CustomerProfileProvider>
          </TranslationProvider>
        </ThemeProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
