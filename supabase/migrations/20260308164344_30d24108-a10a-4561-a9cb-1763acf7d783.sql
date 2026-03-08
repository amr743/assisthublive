
CREATE OR REPLACE FUNCTION public.notify_task_time()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Only notify for plan_published-like events (e.g. task creation by someone else)
  -- Task start/due time alerts are now handled client-side via scheduled timers
  -- so we no longer fire notifications when the user manually changes status
  RETURN NEW;
END;
$function$;
