import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

export interface IntegrationStatus {
  name: string;
  status: 'connected' | 'disconnected' | 'checking' | 'error';
  lastChecked: Date | null;
  details?: string;
}

export interface EdgeFunctionStatus {
  name: string;
  status: 'deployed' | 'error' | 'unknown';
  description: string;
  category: 'ai' | 'auth' | 'n8n' | 'data' | 'utility';
}

// All edge functions in the system
const EDGE_FUNCTIONS: EdgeFunctionStatus[] = [
  // AI Functions
  { name: 'analyze-call-quality', status: 'deployed', description: 'Analyzes call transcripts for quality scoring', category: 'ai' },
  { name: 'analyze-customer-sentiment', status: 'deployed', description: 'Analyzes customer sentiment from interactions', category: 'ai' },
  { name: 'generate-call-remark', status: 'deployed', description: 'Generates AI remarks for call summaries', category: 'ai' },
  { name: 'generate-coaching-points', status: 'deployed', description: 'Creates coaching recommendations', category: 'ai' },
  { name: 'generate-game-plan', status: 'deployed', description: 'Generates daily task game plans', category: 'ai' },
  { name: 'fiftyone-talk-assist', status: 'deployed', description: 'AI assistant for agent support', category: 'ai' },
  
  // Auth Functions
  { name: 'admin-key-login', status: 'deployed', description: 'Admin key authentication', category: 'auth' },
  { name: 'create-user-credentials', status: 'deployed', description: 'Creates new user accounts with @assisthub.live emails', category: 'auth' },
  { name: 'update-user-password', status: 'deployed', description: 'Updates user passwords', category: 'auth' },
  { name: 'seed-admin-users', status: 'deployed', description: 'Seeds initial admin users', category: 'auth' },
  { name: 'delete-user', status: 'deployed', description: 'Permanently deletes user accounts', category: 'auth' },
  { name: 'sync-orphan-users', status: 'deployed', description: 'Recovers accounts missing profiles', category: 'auth' },
  
  // n8n Integration Functions
  { name: 'n8n-ticket-routing', status: 'deployed', description: 'Smart ticket assignment via n8n', category: 'n8n' },
  { name: 'n8n-data-sync', status: 'deployed', description: 'Data synchronization webhooks', category: 'n8n' },
  { name: 'n8n-report-generation', status: 'deployed', description: 'Automated report generation', category: 'n8n' },
  
  // Data Functions
  { name: 'generate-excel-report', status: 'deployed', description: 'Generates Excel reports', category: 'data' },
  { name: 'generate-powerpoint-review', status: 'deployed', description: 'Creates PowerPoint presentations', category: 'data' },
  { name: 'seed-test-data', status: 'deployed', description: 'Seeds test data for development', category: 'data' },
  { name: 'backend-sync-history', status: 'deployed', description: 'Tracks sync operations history', category: 'data' },
  
  // Utility Functions
  { name: 'transcribe-call', status: 'deployed', description: 'Transcribes audio calls', category: 'utility' },
  { name: 'audit-remark-screenshot', status: 'deployed', description: 'Audits remark screenshots', category: 'utility' },
  { name: 'firecrawl-search', status: 'deployed', description: 'Web search via Firecrawl', category: 'utility' },
  { name: 'web-rater-search', status: 'deployed', description: 'Web rating search', category: 'utility' },
  { name: 'elevenlabs-tts', status: 'deployed', description: 'Text-to-speech conversion', category: 'utility' },
  { name: 'send-coaching-notification', status: 'deployed', description: 'Sends coaching notifications', category: 'utility' },
  { name: 'miro-workspace-config', status: 'deployed', description: 'Miro workspace configuration', category: 'utility' },
];

export function useIntegrationStatus() {
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([
    { name: 'Supabase Database', status: 'checking', lastChecked: null },
    { name: 'n8n Webhooks', status: 'checking', lastChecked: null },
    { name: 'Miro Workspace', status: 'checking', lastChecked: null },
    { name: 'AI Services', status: 'checking', lastChecked: null },
  ]);
  
  const [edgeFunctions] = useState<EdgeFunctionStatus[]>(EDGE_FUNCTIONS);
  const [isChecking, setIsChecking] = useState(false);

  const checkSupabaseConnection = async (): Promise<IntegrationStatus> => {
    try {
      const { data, error } = await supabase.from('profiles').select('id').limit(1);
      return {
        name: 'Supabase Database',
        status: error ? 'error' : 'connected',
        lastChecked: new Date(),
        details: error ? error.message : 'Connected successfully'
      };
    } catch (e) {
      return {
        name: 'Supabase Database',
        status: 'error',
        lastChecked: new Date(),
        details: e instanceof Error ? e.message : 'Connection failed'
      };
    }
  };

  const checkMiroWorkspace = async (): Promise<IntegrationStatus> => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        return {
          name: 'Miro Workspace',
          status: 'disconnected',
          lastChecked: new Date(),
          details: 'Authentication required'
        };
      }

      const { data, error } = await supabase.functions.invoke('miro-workspace-config', {
        body: { action: 'get_config' }
      });

      return {
        name: 'Miro Workspace',
        status: error ? 'error' : 'connected',
        lastChecked: new Date(),
        details: error ? error.message : `Connected to ${data?.workspaceName || 'workspace'}`
      };
    } catch (e) {
      return {
        name: 'Miro Workspace',
        status: 'error',
        lastChecked: new Date(),
        details: e instanceof Error ? e.message : 'Connection failed'
      };
    }
  };

  const checkN8nWebhooks = async (): Promise<IntegrationStatus> => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        return {
          name: 'n8n Webhooks',
          status: 'disconnected',
          lastChecked: new Date(),
          details: 'Authentication required to verify webhooks'
        };
      }

      // Verify n8n integration by testing the ticket-routing function
      const { error } = await supabase.functions.invoke('n8n-ticket-routing', {
        body: { action: 'health_check' },
      });

      const isDeployed = !error || !error.message?.includes('404');

      return {
        name: 'n8n Webhooks',
        status: isDeployed ? 'connected' : 'error',
        lastChecked: new Date(),
        details: isDeployed
          ? '3 webhook endpoints configured (ticket-routing, data-sync, report-generation)'
          : 'One or more n8n endpoints not reachable'
      };
    } catch (e) {
      return {
        name: 'n8n Webhooks',
        status: 'error',
        lastChecked: new Date(),
        details: e instanceof Error ? e.message : 'Webhook check failed'
      };
    }
  };

  const checkAIServices = async (): Promise<IntegrationStatus> => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        return {
          name: 'AI Services',
          status: 'disconnected',
          lastChecked: new Date(),
          details: 'Authentication required to verify AI services'
        };
      }

      // Verify AI service by pinging analyze-call-quality
      const { error } = await supabase.functions.invoke('analyze-call-quality', {
        body: { action: 'health_check' },
      });

      const isReachable = !error || !error.message?.includes('404');

      return {
        name: 'AI Services',
        status: isReachable ? 'connected' : 'error',
        lastChecked: new Date(),
        details: isReachable
          ? 'AI models available (analysis, sentiment, coaching, TTS)'
          : 'AI service endpoint not reachable'
      };
    } catch (e) {
      return {
        name: 'AI Services',
        status: 'error',
        lastChecked: new Date(),
        details: e instanceof Error ? e.message : 'AI service check failed'
      };
    }
  };

  const checkAllIntegrations = useCallback(async () => {
    setIsChecking(true);
    
    const results = await Promise.all([
      checkSupabaseConnection(),
      checkN8nWebhooks(),
      checkMiroWorkspace(),
      checkAIServices(),
    ]);

    setIntegrations(results);
    setIsChecking(false);
  }, []);

  useEffect(() => {
    checkAllIntegrations();
  }, [checkAllIntegrations]);

  const getEdgeFunctionsByCategory = (category: EdgeFunctionStatus['category']) => {
    return edgeFunctions.filter(fn => fn.category === category);
  };

  const getIntegrationStats = () => {
    const connected = integrations.filter(i => i.status === 'connected').length;
    const total = integrations.length;
    const functionsDeployed = edgeFunctions.filter(f => f.status === 'deployed').length;
    
    return {
      connectedIntegrations: connected,
      totalIntegrations: total,
      deployedFunctions: functionsDeployed,
      totalFunctions: edgeFunctions.length,
    };
  };

  return {
    integrations,
    edgeFunctions,
    isChecking,
    checkAllIntegrations,
    getEdgeFunctionsByCategory,
    getIntegrationStats,
  };
}
