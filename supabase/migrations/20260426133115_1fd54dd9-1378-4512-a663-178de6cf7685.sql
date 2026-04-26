
DROP POLICY IF EXISTS "Hierarchy can read candidate cvs" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated can upload candidate cvs" ON storage.objects;

CREATE POLICY "Recruiters+ can read candidate cvs"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'candidate-cvs'
    AND (
      has_role(auth.uid(), 'admin')
      OR has_role(auth.uid(), 'agent')
      OR has_role(auth.uid(), 'senior_agent')
      OR has_role(auth.uid(), 'team_leader')
      OR has_role(auth.uid(), 'operation_manager')
      OR has_role(auth.uid(), 'business_line_manager')
      OR has_role(auth.uid(), 'coach')
      OR has_role(auth.uid(), 'trainer')
      OR has_role(auth.uid(), 'quality')
    )
  );

CREATE POLICY "Recruiters+ can upload candidate cvs"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'candidate-cvs'
    AND (
      has_role(auth.uid(), 'admin')
      OR has_role(auth.uid(), 'agent')
      OR has_role(auth.uid(), 'senior_agent')
      OR has_role(auth.uid(), 'team_leader')
      OR has_role(auth.uid(), 'operation_manager')
      OR has_role(auth.uid(), 'business_line_manager')
      OR has_role(auth.uid(), 'coach')
      OR has_role(auth.uid(), 'trainer')
    )
  );
