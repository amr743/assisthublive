import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { MicrosoftAuthProvider } from "@/contexts/MicrosoftAuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { MainLayout } from "@/components/layout/MainLayout";
import { LanguageProvider } from "@/components/layout/LanguageToggle";

// Pages
import Dashboard from "./pages/Dashboard";
import StartLiveCall from "./pages/StartLiveCall";
import AdminLogin from "./pages/AdminLogin";
import CustomerProfile from "./pages/CustomerProfile";
import Monitor from "./pages/Monitor";
import MetricsDashboard from "./pages/MetricsDashboard";
import WebRater from "./pages/WebRater";
import CoachingHub from "./pages/CoachingHub";
import Tickets from "./pages/Tickets";
import AuditHistory from "./pages/AuditHistory";
import CustomerFeedback from "./pages/CustomerFeedback";
import KnowledgeBase from "./pages/KnowledgeBase";
import FiveTalkAssist from "./pages/FiveTalkAssist";
import RoleOverview from "./pages/RoleOverview";
import Planner from "./pages/Planner";
import SystemSettings from "./pages/SystemSettings";
import SharePointDatabase from "./pages/SharePointDatabase";
import OutlookIntegration from "./pages/OutlookIntegration";
import TeamsIntegration from "./pages/TeamsIntegration";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <MicrosoftAuthProvider>
          <LanguageProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter>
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
                <Route path="/outlook-integration" element={
                  <ProtectedRoute>
                    <MainLayout><OutlookIntegration /></MainLayout>
                  </ProtectedRoute>
                } />
                <Route path="/teams-integration" element={
                  <ProtectedRoute>
                    <MainLayout><TeamsIntegration /></MainLayout>
                  </ProtectedRoute>
                } />
                <Route path="/admin-login" element={<AdminLogin />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </BrowserRouter>
          </LanguageProvider>
        </MicrosoftAuthProvider>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
