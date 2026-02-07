-- Admin can delete customers
CREATE POLICY "Admin can delete customers" ON public.customers
FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can delete calls
CREATE POLICY "Admin can delete calls" ON public.calls
FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can delete customer_remarks
CREATE POLICY "Admin can delete customer_remarks" ON public.customer_remarks
FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can delete customer_interactions
CREATE POLICY "Admin can delete customer_interactions" ON public.customer_interactions
FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can delete follow_up_schedules
CREATE POLICY "Admin can delete follow_up_schedules" ON public.follow_up_schedules
FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can delete customer_feedback
CREATE POLICY "Admin can delete customer_feedback" ON public.customer_feedback
FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can delete announcements
CREATE POLICY "Admin can delete announcements" ON public.announcements
FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can delete coaching tickets
CREATE POLICY "Admin can delete coaching_tickets" ON public.coaching_tickets
FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can delete game plan tasks
CREATE POLICY "Admin can delete game_plan_tasks" ON public.game_plan_tasks
FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can manage all calls (update)
CREATE POLICY "Admin can manage all calls" ON public.calls
FOR UPDATE USING (has_role(auth.uid(), 'admin'::app_role));

-- Admin can manage leads database
CREATE POLICY "Admin can manage leads_database" ON public.leads_database
FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));