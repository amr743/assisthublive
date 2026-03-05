
-- 1. Add notification preference columns to user_settings
ALTER TABLE public.user_settings 
  ADD COLUMN IF NOT EXISTS notify_chat boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_tickets boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_tasks boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_leads boolean DEFAULT true;

-- 2. Create notify_ticket_event trigger function
CREATE OR REPLACE FUNCTION public.notify_ticket_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Notify submitter of ticket creation
    INSERT INTO public.notifications (user_id, title, message, type, source_type, source_id)
    VALUES (NEW.submitted_by, 'Ticket Created', 'Your ticket "' || NEW.subject || '" has been submitted.', 'ticket_submitted', 'tickets', NEW.id);

    -- Notify assignee if assigned on creation
    IF NEW.assigned_to IS NOT NULL AND NEW.assigned_to <> NEW.submitted_by THEN
      INSERT INTO public.notifications (user_id, title, message, type, source_type, source_id)
      VALUES (NEW.assigned_to, 'Ticket Assigned to You', 'You have been assigned ticket "' || NEW.subject || '".', 'ticket_assigned', 'tickets', NEW.id);
    END IF;

  ELSIF TG_OP = 'UPDATE' THEN
    -- Notify new assignee when assigned_to changes
    IF NEW.assigned_to IS DISTINCT FROM OLD.assigned_to AND NEW.assigned_to IS NOT NULL THEN
      INSERT INTO public.notifications (user_id, title, message, type, source_type, source_id)
      VALUES (NEW.assigned_to, 'Ticket Assigned to You', 'You have been assigned ticket "' || NEW.subject || '".', 'ticket_assigned', 'tickets', NEW.id);
    END IF;

    -- Notify submitter when status changes
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      INSERT INTO public.notifications (user_id, title, message, type, source_type, source_id)
      VALUES (NEW.submitted_by, 'Ticket Status Updated', 'Your ticket "' || NEW.subject || '" is now ' || NEW.status::text || '.', 'ticket_update', 'tickets', NEW.id);
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Attach trigger
DROP TRIGGER IF EXISTS trg_notify_ticket_event ON public.tickets;
CREATE TRIGGER trg_notify_ticket_event
  AFTER INSERT OR UPDATE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.notify_ticket_event();

-- 3. Create notify_task_time trigger function
CREATE OR REPLACE FUNCTION public.notify_task_time()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'in_progress' THEN
      INSERT INTO public.notifications (user_id, title, message, type, source_type, source_id)
      VALUES (NEW.user_id, 'Task Started: ' || NEW.title, 'Your task "' || NEW.title || '" is now in progress.', 'task_start', 'game_plan_tasks', NEW.id);
    ELSIF NEW.status = 'completed' THEN
      INSERT INTO public.notifications (user_id, title, message, type, source_type, source_id)
      VALUES (NEW.user_id, 'Task Completed: ' || NEW.title, 'Your task "' || NEW.title || '" has been completed.', 'task_due', 'game_plan_tasks', NEW.id);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Attach trigger
DROP TRIGGER IF EXISTS trg_notify_task_time ON public.game_plan_tasks;
CREATE TRIGGER trg_notify_task_time
  AFTER UPDATE ON public.game_plan_tasks
  FOR EACH ROW EXECUTE FUNCTION public.notify_task_time();

-- 4. Update sync_lead_to_customer to detect reallocation and notify
CREATE OR REPLACE FUNCTION public.sync_lead_to_customer()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_user_id uuid;
  v_old_user_id uuid;
  v_old_user_name text;
  v_new_user_name text;
  v_existing_customer_id uuid;
BEGIN
  -- Find the user matching the new cm_name
  SELECT user_id, name INTO v_new_user_id, v_new_user_name
  FROM public.profiles
  WHERE LOWER(TRIM(crm_name)) = LOWER(TRIM(NEW.cm_name))
  LIMIT 1;

  -- If no matching user found, skip
  IF v_new_user_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Check if customer already exists for this student_id
  SELECT id, created_by INTO v_existing_customer_id, v_old_user_id
  FROM public.customers
  WHERE student_id = NEW.student_id
  LIMIT 1;

  IF v_existing_customer_id IS NOT NULL THEN
    -- Customer exists: check if owner changed (reallocation)
    IF v_old_user_id IS DISTINCT FROM v_new_user_id THEN
      -- Get old user name
      SELECT name INTO v_old_user_name FROM public.profiles WHERE user_id = v_old_user_id LIMIT 1;

      -- Update customer owner
      UPDATE public.customers
      SET created_by = v_new_user_id,
          pool_category = COALESCE(NEW.pool_category, pool_category),
          updated_at = now()
      WHERE id = v_existing_customer_id;

      -- Notify old user
      INSERT INTO public.notifications (user_id, title, message, type, source_type, source_id)
      VALUES (v_old_user_id,
              'Student Reallocated',
              'Student "' || COALESCE(NEW.student_name, NEW.student_id) || '" has been reassigned to ' || COALESCE(v_new_user_name, 'another agent') || '.',
              'lead_reallocated', 'customers', v_existing_customer_id);

      -- Notify new user
      INSERT INTO public.notifications (user_id, title, message, type, source_type, source_id)
      VALUES (v_new_user_id,
              'New Student Assigned',
              'Student "' || COALESCE(NEW.student_name, NEW.student_id) || '" has been reassigned to you from ' || COALESCE(v_old_user_name, 'another agent') || '.',
              'lead_reallocated', 'customers', v_existing_customer_id);
    ELSE
      -- Same owner, just update pool_category etc.
      UPDATE public.customers
      SET pool_category = COALESCE(NEW.pool_category, pool_category),
          updated_at = now()
      WHERE id = v_existing_customer_id;
    END IF;
  ELSE
    -- New customer: insert
    INSERT INTO public.customers (student_id, name, phone, age, created_by, pool_category, student_level, registration_date)
    VALUES (
      NEW.student_id,
      COALESCE(NEW.student_name, 'Unknown'),
      '',
      0,
      v_new_user_id,
      NEW.pool_category,
      NEW.student_level,
      NEW.registration_date
    );
  END IF;

  RETURN NEW;
END;
$$;
