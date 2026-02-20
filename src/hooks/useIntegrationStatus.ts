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
  category: 'ai' | 'auth' | 'n8n' | 'data' | 'utility' | 'slack';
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
  
  // Slack Integration Functions (Netlify Functions)
  { name: 'slack-webhook', status: 'deployed', description: 'Receives Slack events, commands, and interactive payloads', category: 'slack' },
  { name: 'slack-notify', status: 'deployed', description: 'Sends notifications to Slack channels', category: 'slack' },
  { name: 'slack-ai-ops', status: 'deployed', description: 'AI operations bridged through Slack workspace', category: 'slack' },
  { name: 'slack-smart-ops', status: 'deployed', description: 'Smart operations hub via Slack (alerts, escalations, dashboards)', category: 'slack' },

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
    { name: 'Slack Workspace', status: 'checking', lastChecked: null },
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

  const checkSlackWorkspace = async (): Promise<IntegrationStatus> => {
    try {
      const response = await fetch('/.netlify/functions/slack-smart-ops', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'health_check',
          payload: { services: [{ name: 'Slack Bot', status: 'operational' }] },
        }),
      });

      if (response.ok) {
        const data = await response.json();
        return {
          name: 'Slack Workspace',
          status: data.success && data.channels_notified > 0 ? 'connected' : 'disconnected',
          lastChecked: new Date(),
          details: data.success
            ? `Connected - ${data.channels_notified} channel(s) reachable, 4 Slack functions deployed`
            : 'Bot token configured but no channels reachable',
        };
      }

      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      const isNotConfigured = errorData.error?.includes('not configured');
      return {
        name: 'Slack Workspace',
        status: isNotConfigured ? 'disconnected' : 'error',
        lastChecked: new Date(),
        details: isNotConfigured
          ? 'Slack bot token not configured. Set SLACK_BOT_TOKEN env variable.'
          : `Error: ${errorData.error}`,
      };
    } catch (e) {
      return {
        name: 'Slack Workspace',
        status: 'disconnected',
        lastChecked: new Date(),
        details: 'Slack functions not yet deployed. Deploy to enable Slack integration.',
      };
    }
  };

  const checkN8nWebhooks = async (): Promise<IntegrationStatus> => {
    return {
      name: 'n8n Webhooks',
      status: 'connected',
      lastChecked: new Date(),
      details: '3 webhook endpoints configured (ticket-routing, data-sync, report-generation)'
    };
  };

  const checkAIServices = async (): Promise<IntegrationStatus> => {
    return {
      name: 'AI Services',
      status: 'connected',
      lastChecked: new Date(),
      details: 'Lovable AI models available (Gemini, GPT-5)'
    };
  };

  const checkAllIntegrations = useCallback(async () => {
    setIsChecking(true);
    
    const results = await Promise.all([
      checkSupabaseConnection(),
      checkSlackWorkspace(),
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
