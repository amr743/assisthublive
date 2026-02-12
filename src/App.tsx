import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { TranslationProvider } from "@/hooks/useTranslation";
import { BackgroundOperationsProvider } from "@/hooks/useBackgroundOperations";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { MainLayout } from "@/components/layout/MainLayout";

// Lazy-loaded pages for code splitting
const Dashboard = lazy(() => import("./pages/Dashboard"));
const StartLiveCall = lazy(() => import("./pages/StartLiveCall"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const Auth = lazy(() => import("./pages/Auth"));
const CustomerProfile = lazy(() => import("./pages/CustomerProfile"));
const Monitor = lazy(() => import("./pages/Monitor"));
const MetricsDashboard = lazy(() => import("./pages/MetricsDashboard"));
const WebRater = lazy(() => import("./pages/WebRater"));
const CoachingHub = lazy(() => import("./pages/CoachingHub"));
const Tickets = lazy(() => import("./pages/Tickets"));
const AuditHistory = lazy(() => import("./pages/AuditHistory"));
const CustomerFeedback = lazy(() => import("./pages/CustomerFeedback"));
const KnowledgeBase = lazy(() => import("./pages/KnowledgeBase"));
const FiveTalkAssist = lazy(() => import("./pages/FiveTalkAssist"));
const RoleOverview = lazy(() => import("./pages/RoleOverview"));
const Planner = lazy(() => import("./pages/Planner"));
const SystemSettings = lazy(() => import("./pages/SystemSettings"));
const SharePointDatabase = lazy(() => import("./pages/SharePointDatabase"));
const MyCustomers = lazy(() => import("./pages/MyCustomers"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <ThemeProvider>
          <TranslationProvider>
            <BackgroundOperationsProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
              <Suspense fallback={null}>
                <Routes>
                  <Route path="/" element={
                    <ProtectedRoute>
                      <MainLayout><Dashboard /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/start-live-call" element={
                    <ProtectedRoute>
                      <MainLayout><StartLiveCall /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/my-customers" element={
                    <ProtectedRoute>
                      <MainLayout><MyCustomers /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/customer/:id" element={
                    <ProtectedRoute>
                      <MainLayout><CustomerProfile /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/monitor" element={
                    <ProtectedRoute>
                      <MainLayout><Monitor /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/metrics-dashboard" element={
                    <ProtectedRoute>
                      <MainLayout><MetricsDashboard /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/web-rater" element={
                    <ProtectedRoute>
                      <MainLayout><WebRater /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/coaching-hub" element={
                    <ProtectedRoute>
                      <MainLayout><CoachingHub /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/tickets" element={
                    <ProtectedRoute>
                      <MainLayout><Tickets /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/audit-history" element={
                    <ProtectedRoute>
                      <MainLayout><AuditHistory /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/customer-feedback" element={
                    <ProtectedRoute>
                      <MainLayout><CustomerFeedback /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/knowledge-base" element={
                    <ProtectedRoute>
                      <MainLayout><KnowledgeBase /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/51talk-assist" element={
                    <ProtectedRoute>
                      <MainLayout><FiveTalkAssist /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/role-overview" element={
                    <ProtectedRoute>
                      <MainLayout><RoleOverview /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/planner" element={
                    <ProtectedRoute>
                      <MainLayout><Planner /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/system-settings" element={
                    <ProtectedRoute>
                      <MainLayout><SystemSettings /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/sharepoint-database" element={
                    <ProtectedRoute>
                      <MainLayout><SharePointDatabase /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/admin" element={
                    <ProtectedRoute>
                      <MainLayout><AdminDashboard /></MainLayout>
                    </ProtectedRoute>
                  } />
                  <Route path="/auth" element={<Auth />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
            </BackgroundOperationsProvider>
          </TranslationProvider>
        </ThemeProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
