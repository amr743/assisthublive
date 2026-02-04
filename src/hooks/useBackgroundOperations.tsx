import { useState, useCallback, createContext, useContext, ReactNode } from 'react';

export interface BackgroundOperation {
  id: string;
  type: 'recording' | 'analysis' | 'upload' | 'generation' | 'transcription';
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  title: string;
  data?: any;
  error?: string;
  startedAt: Date;
  completedAt?: Date;
}

interface BackgroundOperationsContextType {
  operations: BackgroundOperation[];
  addOperation: (op: Omit<BackgroundOperation, 'id' | 'startedAt'>) => string;
  updateOperation: (id: string, updates: Partial<BackgroundOperation>) => void;
  removeOperation: (id: string) => void;
  getOperation: (id: string) => BackgroundOperation | undefined;
  hasRunningOperations: boolean;
  runningCount: number;
}

const BackgroundOperationsContext = createContext<BackgroundOperationsContextType | null>(null);

export function BackgroundOperationsProvider({ children }: { children: ReactNode }) {
  const [operations, setOperations] = useState<BackgroundOperation[]>([]);

  const addOperation = useCallback((op: Omit<BackgroundOperation, 'id' | 'startedAt'>) => {
    const id = crypto.randomUUID();
    const newOp: BackgroundOperation = {
      ...op,
      id,
      startedAt: new Date(),
    };
    setOperations(prev => [...prev, newOp]);
    return id;
  }, []);

  const updateOperation = useCallback((id: string, updates: Partial<BackgroundOperation>) => {
    setOperations(prev => prev.map(op => 
      op.id === id ? { ...op, ...updates } : op
    ));
  }, []);

  const removeOperation = useCallback((id: string) => {
    setOperations(prev => prev.filter(op => op.id !== id));
  }, []);

  const getOperation = useCallback((id: string) => {
    return operations.find(op => op.id === id);
  }, [operations]);

  const hasRunningOperations = operations.some(op => op.status === 'running');
  const runningCount = operations.filter(op => op.status === 'running').length;

  const value = {
    operations,
    addOperation,
    updateOperation,
    removeOperation,
    getOperation,
    hasRunningOperations,
    runningCount,
  };

  return (
    <BackgroundOperationsContext.Provider value={value}>
      {children}
    </BackgroundOperationsContext.Provider>
  );
}

export function useBackgroundOperations() {
  const context = useContext(BackgroundOperationsContext);
  if (!context) {
    throw new Error('useBackgroundOperations must be used within BackgroundOperationsProvider');
  }
  return context;
}

// Helper hook for running a single background operation
export function useBackgroundTask() {
  const { addOperation, updateOperation, removeOperation } = useBackgroundOperations();

  const runTask = useCallback(async (
    title: string,
    type: BackgroundOperation['type'],
    task: (updateProgress: (progress: number) => void) => Promise<unknown>
  ): Promise<{ success: boolean; data?: unknown; error?: string; operationId: string }> => {
    const operationId = addOperation({
      type,
      status: 'running',
      progress: 0,
      title,
    });

    try {
      const result = await task((progress) => {
        updateOperation(operationId, { progress });
      });

      updateOperation(operationId, {
        status: 'completed',
        progress: 100,
        data: result,
        completedAt: new Date(),
      });

      setTimeout(() => removeOperation(operationId), 30000);

      return { success: true, data: result, operationId };
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      updateOperation(operationId, {
        status: 'failed',
        error: errorMessage,
        completedAt: new Date(),
      });

      return { success: false, error: errorMessage, operationId };
    }
  }, [addOperation, updateOperation, removeOperation]);

  return { runTask };
}
