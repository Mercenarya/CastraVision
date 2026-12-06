-- Read-only schema metadata; no business rows, secrets, or migration SQL bodies.
SELECT jsonb_build_object(
  'database_time', current_timestamp,
  'tables', (
    SELECT jsonb_agg(jsonb_build_object(
      'schema', n.nspname, 'name', c.relname, 'rls', c.relrowsecurity,
      'columns', (SELECT jsonb_agg(jsonb_build_object(
        'name', a.attname, 'type', format_type(a.atttypid,a.atttypmod),
        'nullable', NOT a.attnotnull, 'position', a.attnum
      ) ORDER BY a.attnum) FROM pg_attribute a
        WHERE a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped),
      'constraints', (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'name', k.conname, 'kind', k.contype,
        'columns', (SELECT jsonb_agg(a.attname ORDER BY u.ord)
          FROM unnest(k.conkey) WITH ORDINALITY u(num,ord)
          JOIN pg_attribute a ON a.attrelid=k.conrelid AND a.attnum=u.num),
        'target', CASE WHEN k.contype='f' THEN k.confrelid::regclass::text END,
        'target_columns', (SELECT jsonb_agg(a.attname ORDER BY u.ord)
          FROM unnest(k.confkey) WITH ORDINALITY u(num,ord)
          JOIN pg_attribute a ON a.attrelid=k.confrelid AND a.attnum=u.num),
        'on_delete', CASE WHEN k.contype='f' THEN k.confdeltype::text END,
        'validated', k.convalidated
      ) ORDER BY k.conname), '[]'::jsonb) FROM pg_constraint k
        WHERE k.conrelid=c.oid AND k.contype IN ('p','u','f','c')),
      'indexes', (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'name', ic.relname, 'unique', i.indisunique, 'valid', i.indisvalid,
        'method', am.amname
      ) ORDER BY ic.relname),'[]'::jsonb)
        FROM pg_index i JOIN pg_class ic ON ic.oid=i.indexrelid
        JOIN pg_am am ON am.oid=ic.relam WHERE i.indrelid=c.oid),
      'policies', (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'name', p.policyname, 'command', p.cmd, 'roles', p.roles
      ) ORDER BY p.policyname),'[]'::jsonb) FROM pg_policies p
        WHERE p.schemaname=n.nspname AND p.tablename=c.relname)
    ) ORDER BY n.nspname,c.relname)
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE c.relkind IN ('r','p')
      AND n.nspname IN ('public','platform_private','membership_private')
  ),
  'migrations', (SELECT jsonb_agg(jsonb_build_object('version',version,'name',name)
    ORDER BY version) FROM supabase_migrations.schema_migrations)
) AS catalog;
