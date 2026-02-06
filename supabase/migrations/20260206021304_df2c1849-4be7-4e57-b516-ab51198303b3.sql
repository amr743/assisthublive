-- Update the existing credentials.revoke action to credentials.delete
UPDATE public.system_actions 
SET 
  action_code = 'credentials.delete',
  action_name = 'Delete User Account',
  description = 'Permanently delete a user account from the system (auth, profile, roles)'
WHERE action_code = 'credentials.revoke';

-- Remove the reactivate action since deleted users cannot be reactivated
DELETE FROM public.action_permissions 
WHERE action_id IN (
  SELECT id FROM public.system_actions WHERE action_code = 'credentials.reactivate'
);

DELETE FROM public.system_actions 
WHERE action_code = 'credentials.reactivate';