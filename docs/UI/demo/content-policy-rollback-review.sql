-- REVIEW ONLY. Do not execute on hosted without separate approval.
-- Restore a compatible pre-policy API/frontend first: new code requires these RPCs.
-- Removing enforcement reopens the lexical-policy gap. Business data is preserved.
begin;
drop function if exists public.assess_content_policy(uuid,jsonb,text);
drop function if exists public.save_business_profile(uuid,text,jsonb);
-- Cascades only this migration's policy helper functions and dependent zz_content_policy triggers.
drop schema if exists content_policy_private cascade;
notify pgrst,'reload schema';
commit;
