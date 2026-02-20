import { useState, useCallback } from 'react';
import { toast } from 'sonner';
import {
  sendSlackNotification,
  runSlackAIOperation,
  executeSmartOps,
  checkSlackConnection,
  type SlackNotification,
  type SlackAIRequest,
  type SmartOpsRequest,
  type SlackNotifyResponse,
  type SlackAIResponse,
  type SmartOpsResponse,
} from '@/lib/slackService';

interface SlackOperationState {
  loading: boolean;
  error: string | null;
  lastResult: unknown;
}

export function useSlackIntegration() {
  const [state, setState] = useState<SlackOperationState>({
    loading: false,
    error: null,
    lastResult: null,
  });
  const [connectionStatus, setConnectionStatus] = useState<{
    connected: boolean;
    details: string;
    checking: boolean;
  }>({
    connected: false,
    details: 'Not checked',
    checking: false,
  });

  // Generic operation wrapper with loading/error state
  const runOperation = useCallback(
    async <T>(
      label: string,
      fn: () => Promise<T>,
      showToast = true
    ): Promise<T | null> => {
      setState({ loading: true, error: null, lastResult: null });
      try {
        const result = await fn();
        setState({ loading: false, error: null, lastResult: result });
        if (showToast) {
          toast.success(`${label} completed`);
        }
        return result;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Operation failed';
        setState({ loading: false, error: message, lastResult: null });
        if (showToast) {
          toast.error(`${label} failed: ${message}`);
        }
        return null;
      }
    },
    []
  );

  // Send a notification to Slack
  const notify = useCallback(
    (notification: SlackNotification): Promise<SlackNotifyResponse | null> =>
      runOperation('Slack notification', () => sendSlackNotification(notification)),
    [runOperation]
  );

  // Run an AI operation via Slack
  const runAI = useCallback(
    (request: SlackAIRequest): Promise<SlackAIResponse | null> =>
      runOperation('Slack AI operation', () => runSlackAIOperation(request)),
    [runOperation]
  );

  // Execute smart operations via Slack
  const smartOps = useCallback(
    (request: SmartOpsRequest): Promise<SmartOpsResponse | null> =>
      runOperation('Smart operation', () => executeSmartOps(request)),
    [runOperation]
  );

  // Check Slack connection status
  const checkConnection = useCallback(async () => {
    setConnectionStatus((prev) => ({ ...prev, checking: true }));
    try {
      const result = await checkSlackConnection();
      setConnectionStatus({
        connected: result.connected,
        details: result.details,
        checking: false,
      });
      return result;
    } catch {
      setConnectionStatus({
        connected: false,
        details: 'Connection check failed',
        checking: false,
      });
      return { connected: false, details: 'Connection check failed' };
    }
  }, []);

  return {
    // State
    loading: state.loading,
    error: state.error,
    lastResult: state.lastResult,
    connectionStatus,

    // Operations
    notify,
    runAI,
    smartOps,
    checkConnection,

    // Direct access for custom flows
    sendSlackNotification,
    runSlackAIOperation,
    executeSmartOps,
  };
}
