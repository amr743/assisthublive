-- Fix audit-uploads storage policy to restrict access by folder
-- Drop the overly permissive SELECT policy
DROP POLICY IF EXISTS "Authenticated users can view audit files" ON storage.objects;

-- Create restricted SELECT policy - users can only view their own files or management can view all
CREATE POLICY "Users can view their own audit files or management"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'audit-uploads' 
  AND (
    auth.uid()::text = (storage.foldername(name))[1]
    OR public.has_role_or_higher(auth.uid(), 2)
  )
);