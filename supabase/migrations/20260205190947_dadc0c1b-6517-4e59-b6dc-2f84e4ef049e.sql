-- Create enums for sync operations
CREATE TYPE public.sync_operation_type AS ENUM ('import', 'export', 'backup', 'sync', 'delete', 'restore');
CREATE TYPE public.sync_operation_status AS ENUM ('pending', 'in_progress', 'completed', 'failed');

-- Create sync_operations table - tracks all backend sync operations
CREATE TABLE public.sync_operations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operation_type sync_operation_type NOT NULL,
  source_system text NOT NULL,
  target_table text NOT NULL,
  status sync_operation_status NOT NULL DEFAULT 'pending',
  records_processed integer DEFAULT 0,
  records_failed integer DEFAULT 0,
  error_details jsonb DEFAULT '{}'::jsonb,
  triggered_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  started_at timestamptz DEFAULT now(),
  completed_at timestamptz,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- Create backend_metrics table - real-time backend statistics
CREATE TABLE public.backend_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  metric_date date NOT NULL DEFAULT CURRENT_DATE,
  table_name text NOT NULL,
  total_records integer DEFAULT 0,
  sync_operations_count integer DEFAULT 0,
  last_sync_at timestamptz,
  data_size_bytes bigint DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(metric_date, table_name)
);

-- Create data_flow_logs table - tracks data movement through the system
CREATE TABLE public.data_flow_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flow_name text NOT NULL,
  source_endpoint text,
  destination_table text NOT NULL,
  payload_hash text,
  records_count integer DEFAULT 0,
  processing_time_ms integer,
  status text DEFAULT 'completed',
  error_message text,
  triggered_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.sync_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.backend_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_flow_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for sync_operations
CREATE POLICY "Admins can manage all sync operations"
ON public.sync_operations FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Management can view sync operations"
ON public.sync_operations FOR SELECT
USING (has_role_or_higher(auth.uid(), 2));

CREATE POLICY "TL+ can create sync operations"
ON public.sync_operations FOR INSERT
WITH CHECK (has_role_or_higher(auth.uid(), 3));

-- RLS Policies for backend_metrics
CREATE POLICY "Admins can manage backend metrics"
ON public.backend_metrics FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Management can view backend metrics"
ON public.backend_metrics FOR SELECT
USING (has_role_or_higher(auth.uid(), 2));

CREATE POLICY "RTA can manage backend metrics"
ON public.backend_metrics FOR ALL
USING (has_role(auth.uid(), 'realtime_analyst'::app_role));

-- RLS Policies for data_flow_logs
CREATE POLICY "Admins can manage data flow logs"
ON public.data_flow_logs FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Management can view data flow logs"
ON public.data_flow_logs FOR SELECT
USING (has_role_or_higher(auth.uid(), 2));

-- Create function to update backend_metrics updated_at
CREATE OR REPLACE FUNCTION public.update_backend_metrics_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create trigger for backend_metrics
CREATE TRIGGER update_backend_metrics_updated_at
  BEFORE UPDATE ON public.backend_metrics
  FOR EACH ROW
  EXECUTE FUNCTION public.update_backend_metrics_timestamp();

-- Create function to log sync operation completion to announcements
CREATE OR REPLACE FUNCTION public.announce_sync_operation()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'completed' AND OLD.status = 'in_progress' THEN
    INSERT INTO announcements (
      title,
      content,
      category,
      created_by,
      thread_type,
      source_table,
      source_id,
      is_system_generated
    )
    VALUES (
      'Sync Operation Completed',
      NEW.operation_type || ' from ' || NEW.source_system || ' to ' || NEW.target_table || ': ' || NEW.records_processed || ' records processed',
      'info',
      COALESCE(NEW.triggered_by, '00000000-0000-0000-0000-000000000000'::uuid),
      'system_sync',
      'sync_operations',
      NEW.id,
      true
    );
  ELSIF NEW.status = 'failed' AND OLD.status = 'in_progress' THEN
    INSERT INTO announcements (
      title,
      content,
      category,
      created_by,
      thread_type,
      source_table,
      source_id,
      is_system_generated
    )
    VALUES (
      'Sync Operation Failed',
      NEW.operation_type || ' from ' || NEW.source_system || ' to ' || NEW.target_table || ' failed: ' || COALESCE(NEW.error_details->>'message', 'Unknown error'),
      'warning',
      COALESCE(NEW.triggered_by, '00000000-0000-0000-0000-000000000000'::uuid),
      'system_sync',
      'sync_operations',
      NEW.id,
      true
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger for sync operation announcements
CREATE TRIGGER sync_operation_announcement
  AFTER UPDATE ON public.sync_operations
  FOR EACH ROW
  EXECUTE FUNCTION public.announce_sync_operation();