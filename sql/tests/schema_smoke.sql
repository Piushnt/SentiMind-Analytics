-- Smoke test en lecture seule : échoue avec une exception si le socle ou la sécurité manque.
-- Exécuter après migrations dans une base de test Supabase.
do $$
declare
  expected_tables text[] := array[
    'workspaces', 'workspace_memberships', 'projects', 'surveys', 'survey_questions', 'survey_versions',
    'survey_publications', 'survey_responses', 'datasets', 'dataset_versions', 'ingestion_jobs',
    'governance_reviews', 'governance_decisions', 'analysis_runs', 'analysis_artifacts',
    'copilot_conversations', 'copilot_messages', 'copilot_citations', 'watch_sources',
    'watch_runs', 'watch_items', 'embedding_references', 'lineage_edges', 'audit_events'
  ];
  required_buckets text[] := array[
    'source-datasets', 'survey-attachments', 'analysis-exports', 'audit-evidence'
  ];
  item text;
  expected_policy text;
begin
  foreach item in array expected_tables loop
    if not exists (
      select 1 from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relname = item and c.relkind = 'r' and c.relrowsecurity
    ) then
      raise exception 'Table absente ou RLS inactif : public.%', item;
    end if;
  end loop;

  foreach item in array required_buckets loop
    if not exists (select 1 from storage.buckets b where b.id = item and b.public is false) then
      raise exception 'Bucket absent ou public : %', item;
    end if;
  end loop;


  foreach expected_policy in array array[
    'workspaces_read_member', 'workspaces_create_self', 'workspaces_update_admin',
    'memberships_read_member', 'memberships_add_non_owner', 'memberships_update_non_owner', 'memberships_remove_non_owner',
    'projects_read_member', 'projects_edit', 'surveys_read_member', 'surveys_edit',
    'survey_questions_read_member', 'survey_questions_edit', 'survey_versions_read_member', 'survey_versions_add_editor', 'survey_publications_read_member', 'survey_responses_read_editor',
    'datasets_read_member', 'datasets_edit', 'dataset_versions_read_member', 'ingestion_jobs_read_member',
    'governance_reviews_read_member', 'governance_decisions_read_member', 'analysis_runs_read_member', 'analysis_artifacts_read_editor',
    'copilot_conversations_read_editor', 'copilot_messages_read_editor', 'copilot_citations_read_editor',
    'watch_sources_read_member', 'watch_sources_edit', 'watch_runs_read_member', 'watch_items_read_editor',
    'embedding_references_read_member', 'lineage_edges_read_member', 'audit_events_read_admin',
    'sentimind_source_read_editor', 'sentimind_source_add_editor', 'sentimind_source_update_editor', 'sentimind_source_delete_editor',
    'sentimind_survey_files_read_editor', 'sentimind_survey_files_add_editor', 'sentimind_survey_files_update_editor', 'sentimind_survey_files_delete_editor',
    'sentimind_exports_read_member', 'sentimind_audit_evidence_read_admin'
  ] loop
    if not exists (
      select 1 from pg_policies
      where policyname = expected_policy
        and ((schemaname = 'public' and tablename <> 'objects') or (schemaname = 'storage' and tablename = 'objects'))
    ) then
      raise exception 'Policy attendue absente : %', expected_policy;
    end if;
  end loop;

  if not exists (
    select 1 from pg_constraint c
    join pg_class r on r.oid = c.conrelid
    join pg_namespace n on n.oid = r.relnamespace
    where n.nspname = 'public' and r.relname = 'dataset_versions' and c.contype = 'f'
      and c.conname = 'dataset_versions_dataset_id_workspace_id_fkey'
  ) then
    raise exception 'La relation dataset_versions vers datasets est absente.';
  end if;

  if not exists (select 1 from pg_trigger t join pg_class r on r.oid=t.tgrelid join pg_namespace n on n.oid=r.relnamespace
    where n.nspname='public' and r.relname='audit_events' and t.tgname='audit_events_immutable' and not t.tgisinternal) then
    raise exception 'Le trigger d’immutabilité sur audit_events est absent.';
  end if;

  if not exists (select 1 from pg_trigger t join pg_class r on r.oid=t.tgrelid join pg_namespace n on n.oid=r.relnamespace
    where n.nspname='public' and r.relname='survey_versions' and t.tgname='survey_versions_immutable' and not t.tgisinternal) then
    raise exception 'Le trigger d’immutabilité sur survey_versions est absent.';
  end if;
  if has_table_privilege('anon', 'public.survey_versions', 'select') then
    raise exception 'Le rôle anon ne doit pas lire les versions d’enquête.';
  end if;
  if has_table_privilege('anon', 'public.survey_versions', 'insert') then
    raise exception 'Le rôle anon ne doit pas créer des versions d’enquête.';
  end if;
  if not has_table_privilege('authenticated', 'public.survey_versions', 'insert') then
    raise exception 'Les utilisateurs authentifiés doivent disposer du grant nécessaire aux policies éditeur.';
  end if;

  if has_table_privilege('anon', 'public.workspaces', 'select') then
    raise exception 'Le rôle anon ne doit pas lire les workspaces.';
  end if;
  if has_table_privilege('authenticated', 'public.analysis_runs', 'insert') then
    raise exception 'Les runs doivent être créés par un service, pas par le navigateur.';
  end if;
end;
$$;
