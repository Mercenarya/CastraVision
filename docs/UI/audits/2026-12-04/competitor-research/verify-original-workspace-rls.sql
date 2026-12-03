-- Read-only visibility check using authenticated DB role and simulated claims.
-- This verifies RLS visibility, not real Supabase Auth login or browser rendering.
BEGIN READ ONLY;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims',
  '{"sub":"0000c60d-69a5-4083-9689-c46cf37a47b4","role":"authenticated"}',true);
SELECT keyword FROM public.competitor_insights
WHERE workspace_id='947b469d-5355-42ed-9867-b1c4b4a4851a'
ORDER BY keyword;
COMMIT;
