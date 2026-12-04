-- The private schema is not exposed by PostgREST. Public RPCs are security invoker.
-- Explicit grants + RLS ensure the caller's JWT governs every query.
CREATE TABLE IF NOT EXISTS legal_tracking.case_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL,
 case_id uuid NOT NULL, title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
 occurred_on date NOT NULL, kind text NOT NULL CHECK (kind IN ('resolution','filing','hearing','note')),
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(owner_id,case_id) REFERENCES legal_tracking.cases(owner_id,id) ON DELETE CASCADE
);
ALTER TABLE legal_tracking.case_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON legal_tracking.case_events FROM PUBLIC,anon,authenticated,service_role;
GRANT USAGE ON SCHEMA legal_tracking TO authenticated;
GRANT SELECT ON legal_tracking.cases,legal_tracking.deadlines,legal_tracking.alerts,legal_tracking.case_events TO authenticated;
GRANT INSERT(id,owner_id,rol,tribunal) ON legal_tracking.cases TO authenticated;
GRANT INSERT(id,owner_id,case_id,label,due_on) ON legal_tracking.deadlines TO authenticated;
GRANT INSERT(id,owner_id,case_id,title,occurred_on,kind) ON legal_tracking.case_events TO authenticated;
GRANT UPDATE(completed) ON legal_tracking.deadlines TO authenticated;
GRANT UPDATE(read_at) ON legal_tracking.alerts TO authenticated;
CREATE POLICY tracking_cases_read ON legal_tracking.cases FOR SELECT TO authenticated USING (owner_id=(SELECT auth.uid()));
CREATE POLICY tracking_cases_insert ON legal_tracking.cases FOR INSERT TO authenticated WITH CHECK (owner_id=(SELECT auth.uid()) AND provider_case_id IS NULL);
CREATE POLICY tracking_deadlines_read ON legal_tracking.deadlines FOR SELECT TO authenticated USING (owner_id=(SELECT auth.uid()));
CREATE POLICY tracking_deadlines_insert ON legal_tracking.deadlines FOR INSERT TO authenticated WITH CHECK (owner_id=(SELECT auth.uid()));
CREATE POLICY tracking_deadlines_update ON legal_tracking.deadlines FOR UPDATE TO authenticated USING (owner_id=(SELECT auth.uid())) WITH CHECK (owner_id=(SELECT auth.uid()));
CREATE POLICY tracking_alerts_read ON legal_tracking.alerts FOR SELECT TO authenticated USING (owner_id=(SELECT auth.uid()));
CREATE POLICY tracking_alerts_update ON legal_tracking.alerts FOR UPDATE TO authenticated USING (owner_id=(SELECT auth.uid())) WITH CHECK (owner_id=(SELECT auth.uid()));
CREATE POLICY tracking_events_read ON legal_tracking.case_events FOR SELECT TO authenticated USING (owner_id=(SELECT auth.uid()));
CREATE POLICY tracking_events_insert ON legal_tracking.case_events FOR INSERT TO authenticated WITH CHECK (owner_id=(SELECT auth.uid()));
CREATE INDEX IF NOT EXISTS tracking_events_owner_case ON legal_tracking.case_events(owner_id,case_id,occurred_on DESC);
CREATE OR REPLACE FUNCTION public.legalhelp_tracking(action text, payload jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE uid uuid := auth.uid(); rid uuid; result jsonb;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'Unauthorized' USING ERRCODE='42501'; END IF;
 IF action = 'dashboard' THEN
 SELECT jsonb_build_object(
 'cases',COALESCE((SELECT jsonb_agg(to_jsonb(c)) FROM (SELECT id,rol,tribunal,provider_case_id,created_at FROM legal_tracking.cases WHERE owner_id=uid ORDER BY created_at DESC LIMIT 500)c),'[]'::jsonb),
 'deadlines',COALESCE((SELECT jsonb_agg(to_jsonb(d)) FROM (SELECT id,case_id,label,due_on::text,completed FROM legal_tracking.deadlines WHERE owner_id=uid AND NOT completed ORDER BY due_on LIMIT 500)d),'[]'::jsonb),
 'alerts',COALESCE((SELECT jsonb_agg(to_jsonb(a)) FROM (SELECT id,case_id,kind,message,event_at,read_at FROM legal_tracking.alerts WHERE owner_id=uid ORDER BY event_at DESC LIMIT 500)a),'[]'::jsonb),
 'events',COALESCE((SELECT jsonb_agg(to_jsonb(e)) FROM (SELECT id,case_id,title,kind,occurred_on::text,created_at FROM legal_tracking.case_events WHERE owner_id=uid ORDER BY occurred_on DESC,created_at DESC LIMIT 500)e),'[]'::jsonb),
 'limited',true) INTO result;
 RETURN result;
 ELSIF action='create_case' THEN
 IF payload->>'authorized' IS DISTINCT FROM 'true' OR coalesce(char_length(trim(payload->>'rol')),0) NOT BETWEEN 1 AND 200 OR coalesce(char_length(trim(payload->>'tribunal')),0) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Invalid case'; END IF;
 INSERT INTO legal_tracking.cases(id,owner_id,rol,tribunal) VALUES(gen_random_uuid(),uid,trim(payload->>'rol'),trim(payload->>'tribunal')) RETURNING id INTO rid;
 ELSIF action='create_deadline' THEN
 IF payload->>'confirmed' IS DISTINCT FROM 'true' OR coalesce(char_length(trim(payload->>'label')),0) NOT BETWEEN 1 AND 200 OR payload->>'dueOn' IS NULL THEN RAISE EXCEPTION 'Invalid deadline'; END IF;
 INSERT INTO legal_tracking.deadlines(id,owner_id,case_id,label,due_on) SELECT gen_random_uuid(),uid,id,trim(payload->>'label'),(payload->>'dueOn')::date FROM legal_tracking.cases WHERE owner_id=uid AND id=(payload->>'caseId')::uuid RETURNING id INTO rid;
 ELSIF action='complete_deadline' THEN
 UPDATE legal_tracking.deadlines SET completed=true WHERE owner_id=uid AND id=(payload->>'id')::uuid RETURNING id INTO rid;
 ELSIF action='read_alert' THEN
 UPDATE legal_tracking.alerts SET read_at=COALESCE(read_at,now()) WHERE owner_id=uid AND id=(payload->>'id')::uuid RETURNING id INTO rid;
 ELSIF action='create_event' THEN
 IF payload->>'confirmed' IS DISTINCT FROM 'true' OR payload->>'occurredOn' IS NULL OR coalesce(char_length(trim(payload->>'title')),0) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Invalid event'; END IF;
 INSERT INTO legal_tracking.case_events(id,owner_id,case_id,title,occurred_on,kind) SELECT gen_random_uuid(),uid,id,trim(payload->>'title'),(payload->>'occurredOn')::date,payload->>'kind' FROM legal_tracking.cases WHERE owner_id=uid AND id=(payload->>'caseId')::uuid RETURNING id INTO rid;
 ELSE RAISE EXCEPTION 'Unknown action'; END IF;
 IF rid IS NULL THEN RAISE EXCEPTION 'Not found' USING ERRCODE='P0002'; END IF;
 RETURN jsonb_build_object('id',rid);
END; $$;
REVOKE ALL ON FUNCTION public.legalhelp_tracking(text,jsonb) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.legalhelp_tracking(text,jsonb) TO authenticated;
