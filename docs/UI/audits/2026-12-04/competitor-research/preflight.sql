SELECT jsonb_build_object(
      'workspaces',(SELECT jsonb_agg(jsonb_build_object('id',id,'name',name))
        FROM public.workspaces WHERE id IN ('947b469d-5355-42ed-9867-b1c4b4a4851a'::uuid,'42f901f0-39d5-443b-a951-a10f55e9cddc'::uuid)),
      'items',(SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.workspace_id,c.keyword),'[]'::jsonb)
        FROM public.competitor_insights c WHERE workspace_id IN ('947b469d-5355-42ed-9867-b1c4b4a4851a'::uuid,'42f901f0-39d5-443b-a951-a10f55e9cddc'::uuid))
    ) AS result;