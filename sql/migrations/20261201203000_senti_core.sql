-- SentiMind Analytics — socle PostgreSQL / Supabase
-- À appliquer uniquement après revue dans un projet Supabase de test.
-- Cette migration ne crée aucune donnée métier fictive et ne stocke aucun secret.

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  slug text not null unique check (slug = lower(slug) and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  created_by uuid not null references auth.users(id) on delete restrict default auth.uid(),
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_memberships (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'analyst', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 160),
  description text not null default '',
  status text not null default 'active' check (status in ('active', 'archived')),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_by uuid references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id)
);

create table if not exists public.surveys (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid,
  title text not null check (char_length(trim(title)) between 1 and 240),
  description text not null default '',
  status text not null default 'draft' check (status in ('draft', 'published', 'closed', 'archived')),
  schema_version text not null default '1.0',
  created_by uuid references auth.users(id) on delete restrict,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (project_id, workspace_id) references public.projects(id, workspace_id) on delete restrict
);

create table if not exists public.survey_questions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  survey_id uuid not null,
  position integer not null check (position >= 0),
  question_type text not null check (question_type in ('choice', 'scale', 'open')),
  prompt text not null check (char_length(trim(prompt)) between 1 and 4000),
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  required boolean not null default false,
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (survey_id, position),
  unique (id, workspace_id),
  foreign key (survey_id, workspace_id) references public.surveys(id, workspace_id) on delete cascade
);

create table if not exists public.survey_publications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  survey_id uuid not null,
  provider text not null check (char_length(trim(provider)) between 1 and 80),
  provider_survey_id text,
  collection_url text,
  status text not null check (status in ('pending', 'published', 'failed', 'closed')),
  provider_metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(provider_metadata) = 'object'),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (survey_id, workspace_id) references public.surveys(id, workspace_id) on delete cascade
);

create table if not exists public.survey_responses (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  survey_id uuid not null,
  publication_id uuid,
  provider_response_id text,
  response_payload jsonb not null check (jsonb_typeof(response_payload) = 'object'),
  received_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (survey_id, workspace_id) references public.surveys(id, workspace_id) on delete cascade,
  foreign key (publication_id, workspace_id) references public.survey_publications(id, workspace_id) on delete no action
);

create table if not exists public.datasets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid,
  name text not null check (char_length(trim(name)) between 1 and 240),
  description text not null default '',
  status text not null default 'active' check (status in ('active', 'archived', 'deleted')),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_by uuid references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (project_id, workspace_id) references public.projects(id, workspace_id) on delete restrict
);

create table if not exists public.dataset_versions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  dataset_id uuid not null,
  version integer not null check (version > 0),
  storage_bucket text not null default 'source-datasets' check (storage_bucket = 'source-datasets'),
  storage_path text not null check (storage_path like workspace_id::text || '/%' and storage_path !~ '(^/|//|(^|/)\.\.?(/|$)|/$)'),
  original_file_name text not null check (char_length(trim(original_file_name)) between 1 and 512),
  media_type text,
  byte_size bigint not null check (byte_size >= 0),
  sha256 text check (sha256 is null or sha256 ~ '^[0-9a-f]{64}$'),
  row_count bigint check (row_count is null or row_count >= 0),
  column_count integer check (column_count is null or column_count >= 0),
  schema_snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(schema_snapshot) = 'object'),
  processing_options jsonb not null default '{}'::jsonb check (jsonb_typeof(processing_options) = 'object'),
  created_by uuid references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (dataset_id, version),
  unique (id, workspace_id),
  unique (storage_bucket, storage_path),
  foreign key (dataset_id, workspace_id) references public.datasets(id, workspace_id) on delete cascade
);

create table if not exists public.ingestion_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid,
  dataset_id uuid,
  dataset_version_id uuid,
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  source_kind text not null default 'upload',
  options jsonb not null default '{}'::jsonb check (jsonb_typeof(options) = 'object'),
  result_summary jsonb not null default '{}'::jsonb check (jsonb_typeof(result_summary) = 'object'),
  error_code text,
  error_message text,
  started_at timestamptz,
  finished_at timestamptz,
  requested_by uuid references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (project_id, workspace_id) references public.projects(id, workspace_id) on delete restrict,
  foreign key (dataset_id, workspace_id) references public.datasets(id, workspace_id) on delete restrict,
  foreign key (dataset_version_id, workspace_id) references public.dataset_versions(id, workspace_id) on delete restrict
);

create table if not exists public.governance_reviews (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  dataset_version_id uuid not null,
  ingestion_job_id uuid,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'needs_review')),
  quality_score numeric(6,3) check (quality_score is null or quality_score between 0 and 100),
  diagnostics jsonb not null default '[]'::jsonb check (jsonb_typeof(diagnostics) = 'array'),
  reservations jsonb not null default '[]'::jsonb check (jsonb_typeof(reservations) = 'array'),
  provider text,
  provider_model text,
  provider_result jsonb not null default '{}'::jsonb check (jsonb_typeof(provider_result) = 'object'),
  created_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (dataset_version_id, workspace_id) references public.dataset_versions(id, workspace_id) on delete cascade,
  foreign key (ingestion_job_id, workspace_id) references public.ingestion_jobs(id, workspace_id) on delete restrict
);

create table if not exists public.governance_decisions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  review_id uuid not null,
  decision_key text not null check (char_length(trim(decision_key)) between 1 and 160),
  rationale text not null default '',
  decided_by uuid references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  foreign key (review_id, workspace_id) references public.governance_reviews(id, workspace_id) on delete cascade
);

create table if not exists public.analysis_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid,
  dataset_version_id uuid,
  governance_review_id uuid,
  module text not null check (module in ('intent', 'quantitative', 'nlp', 'copilot', 'other')),
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  plan_id text,
  request_id text,
  provider text,
  provider_model text,
  parameters jsonb not null default '{}'::jsonb check (jsonb_typeof(parameters) = 'object'),
  result_summary jsonb not null default '{}'::jsonb check (jsonb_typeof(result_summary) = 'object'),
  error_code text,
  error_message text,
  requested_by uuid references auth.users(id) on delete restrict,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (project_id, workspace_id) references public.projects(id, workspace_id) on delete restrict,
  foreign key (dataset_version_id, workspace_id) references public.dataset_versions(id, workspace_id) on delete restrict,
  foreign key (governance_review_id, workspace_id) references public.governance_reviews(id, workspace_id) on delete restrict
);

create table if not exists public.analysis_artifacts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  analysis_run_id uuid not null,
  artifact_kind text not null check (char_length(trim(artifact_kind)) between 1 and 80),
  storage_bucket text not null default 'analysis-exports' check (storage_bucket in ('analysis-exports', 'audit-evidence')),
  storage_path text not null check (storage_path like workspace_id::text || '/%' and storage_path !~ '(^/|//|(^|/)\.\.?(/|$)|/$)'),
  media_type text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  unique (storage_bucket, storage_path),
  foreign key (analysis_run_id, workspace_id) references public.analysis_runs(id, workspace_id) on delete cascade
);

create table if not exists public.copilot_conversations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid,
  title text not null default 'Nouvelle conversation' check (char_length(title) <= 240),
  status text not null default 'active' check (status in ('active', 'archived')),
  created_by uuid references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (project_id, workspace_id) references public.projects(id, workspace_id) on delete restrict
);

create table if not exists public.copilot_messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  conversation_id uuid not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) <= 100000),
  provider text,
  provider_model text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (conversation_id, workspace_id) references public.copilot_conversations(id, workspace_id) on delete cascade
);

create table if not exists public.copilot_citations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  message_id uuid not null,
  source_type text not null check (source_type in ('dataset', 'survey_response', 'analysis', 'document', 'web_item', 'other')),
  source_id text not null,
  locator jsonb not null default '{}'::jsonb check (jsonb_typeof(locator) = 'object'),
  excerpt text not null default '',
  created_at timestamptz not null default now(),
  foreign key (message_id, workspace_id) references public.copilot_messages(id, workspace_id) on delete cascade
);

create table if not exists public.watch_sources (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid,
  source_type text not null check (source_type in ('web', 'rss', 'provider_api', 'social')),
  display_name text not null check (char_length(trim(display_name)) between 1 and 200),
  target text not null,
  status text not null default 'disabled' check (status in ('disabled', 'active', 'paused', 'retired')),
  policy jsonb not null default '{}'::jsonb check (jsonb_typeof(policy) = 'object'),
  created_by uuid references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (project_id, workspace_id) references public.projects(id, workspace_id) on delete restrict
);

create table if not exists public.watch_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  source_id uuid not null,
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  provider text,
  result_summary jsonb not null default '{}'::jsonb check (jsonb_typeof(result_summary) = 'object'),
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, workspace_id),
  foreign key (source_id, workspace_id) references public.watch_sources(id, workspace_id) on delete cascade
);

create table if not exists public.watch_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  source_id uuid not null,
  watch_run_id uuid,
  canonical_url text,
  title text not null default '',
  published_at timestamptz,
  content_text text not null default '',
  content_hash text check (content_hash is null or content_hash ~ '^[0-9a-f]{64}$'),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  collected_at timestamptz not null default now(),
  foreign key (source_id, workspace_id) references public.watch_sources(id, workspace_id) on delete cascade,
  foreign key (watch_run_id, workspace_id) references public.watch_runs(id, workspace_id) on delete no action
);

create table if not exists public.embedding_references (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  source_type text not null check (source_type in ('dataset', 'survey_response', 'analysis', 'document', 'web_item', 'other')),
  source_id text not null,
  provider text not null,
  model text not null,
  dimensions integer check (dimensions is null or dimensions > 0),
  external_reference text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);

create table if not exists public.lineage_edges (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  from_type text not null,
  from_id text not null,
  to_type text not null,
  to_id text not null,
  transform_name text not null,
  run_id uuid,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  foreign key (run_id, workspace_id) references public.analysis_runs(id, workspace_id) on delete restrict
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete restrict,
  event_type text not null check (char_length(trim(event_type)) between 1 and 120),
  entity_type text,
  entity_id text,
  request_id text,
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);

create index if not exists workspace_memberships_user_idx on public.workspace_memberships(user_id, workspace_id);
create index if not exists projects_workspace_status_idx on public.projects(workspace_id, status, created_at desc);
create index if not exists surveys_workspace_status_idx on public.surveys(workspace_id, status, updated_at desc);
create index if not exists survey_questions_survey_order_idx on public.survey_questions(workspace_id, survey_id, position);
create index if not exists survey_responses_survey_received_idx on public.survey_responses(workspace_id, survey_id, received_at desc);
create unique index if not exists survey_responses_provider_id_idx on public.survey_responses(workspace_id, provider_response_id) where provider_response_id is not null;
create index if not exists datasets_workspace_project_idx on public.datasets(workspace_id, project_id, created_at desc);
create index if not exists dataset_versions_dataset_idx on public.dataset_versions(workspace_id, dataset_id, version desc);
create index if not exists ingestion_jobs_workspace_status_idx on public.ingestion_jobs(workspace_id, status, created_at desc);
create index if not exists governance_reviews_dataset_idx on public.governance_reviews(workspace_id, dataset_version_id, created_at desc);
create index if not exists governance_decisions_review_idx on public.governance_decisions(workspace_id, review_id, created_at desc);
create index if not exists analysis_runs_workspace_status_idx on public.analysis_runs(workspace_id, status, created_at desc);
create index if not exists analysis_runs_dataset_module_idx on public.analysis_runs(workspace_id, dataset_version_id, module, created_at desc);
create index if not exists analysis_artifacts_run_idx on public.analysis_artifacts(workspace_id, analysis_run_id);
create index if not exists copilot_conversations_workspace_idx on public.copilot_conversations(workspace_id, project_id, updated_at desc);
create index if not exists copilot_messages_conversation_idx on public.copilot_messages(workspace_id, conversation_id, created_at);
create index if not exists copilot_citations_message_idx on public.copilot_citations(workspace_id, message_id);
create index if not exists watch_sources_workspace_status_idx on public.watch_sources(workspace_id, status, created_at desc);
create index if not exists watch_runs_source_idx on public.watch_runs(workspace_id, source_id, created_at desc);
create index if not exists watch_items_source_collected_idx on public.watch_items(workspace_id, source_id, collected_at desc);
create index if not exists watch_items_content_hash_idx on public.watch_items(workspace_id, content_hash) where content_hash is not null;
create index if not exists embedding_references_source_idx on public.embedding_references(workspace_id, source_type, source_id);
create index if not exists lineage_edges_from_idx on public.lineage_edges(workspace_id, from_type, from_id, created_at);
create index if not exists lineage_edges_to_idx on public.lineage_edges(workspace_id, to_type, to_id, created_at);
create index if not exists audit_events_workspace_created_idx on public.audit_events(workspace_id, created_at desc);
create index if not exists audit_events_workspace_entity_idx on public.audit_events(workspace_id, entity_type, entity_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.current_workspace_role(target_workspace uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select membership.role
  from public.workspace_memberships as membership
  where membership.workspace_id = target_workspace
    and membership.user_id = (select auth.uid())
  limit 1;
$$;

create or replace function public.is_workspace_member(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.current_workspace_role(target_workspace) is not null;
$$;

create or replace function public.can_edit_workspace(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_workspace_role(target_workspace) in ('owner', 'admin', 'analyst'), false);
$$;

create or replace function public.is_workspace_admin(target_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_workspace_role(target_workspace) in ('owner', 'admin'), false);
$$;

create or replace function public.add_workspace_owner_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.workspace_memberships (workspace_id, user_id, role)
  values (new.id, new.created_by, 'owner');
  return new;
end;
$$;

create or replace function public.reject_audit_event_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_events are append-only';
end;
$$;

drop trigger if exists workspaces_add_owner on public.workspaces;
create trigger workspaces_add_owner
  after insert on public.workspaces
  for each row execute function public.add_workspace_owner_membership();

drop trigger if exists workspaces_set_updated_at on public.workspaces;
create trigger workspaces_set_updated_at before update on public.workspaces for each row execute function public.set_updated_at();
drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at before update on public.projects for each row execute function public.set_updated_at();
drop trigger if exists surveys_set_updated_at on public.surveys;
create trigger surveys_set_updated_at before update on public.surveys for each row execute function public.set_updated_at();
drop trigger if exists survey_questions_set_updated_at on public.survey_questions;
create trigger survey_questions_set_updated_at before update on public.survey_questions for each row execute function public.set_updated_at();
drop trigger if exists datasets_set_updated_at on public.datasets;
create trigger datasets_set_updated_at before update on public.datasets for each row execute function public.set_updated_at();
drop trigger if exists ingestion_jobs_set_updated_at on public.ingestion_jobs;
create trigger ingestion_jobs_set_updated_at before update on public.ingestion_jobs for each row execute function public.set_updated_at();
drop trigger if exists analysis_runs_set_updated_at on public.analysis_runs;
create trigger analysis_runs_set_updated_at before update on public.analysis_runs for each row execute function public.set_updated_at();
drop trigger if exists copilot_conversations_set_updated_at on public.copilot_conversations;
create trigger copilot_conversations_set_updated_at before update on public.copilot_conversations for each row execute function public.set_updated_at();
drop trigger if exists watch_sources_set_updated_at on public.watch_sources;
create trigger watch_sources_set_updated_at before update on public.watch_sources for each row execute function public.set_updated_at();
drop trigger if exists audit_events_immutable on public.audit_events;
create trigger audit_events_immutable before update or delete on public.audit_events for each row execute function public.reject_audit_event_mutation();

-- RLS est activé sur toutes les tables applicatives. Les grants ci-dessous n’accordent
-- aucun accès anonyme et ne remplacent jamais les policies.
do $$
declare table_name text;
begin
  foreach table_name in array array[
    'workspaces', 'workspace_memberships', 'projects', 'surveys', 'survey_questions',
    'survey_publications', 'survey_responses', 'datasets', 'dataset_versions', 'ingestion_jobs',
    'governance_reviews', 'governance_decisions', 'analysis_runs', 'analysis_artifacts',
    'copilot_conversations', 'copilot_messages', 'copilot_citations', 'watch_sources',
    'watch_runs', 'watch_items', 'embedding_references', 'lineage_edges', 'audit_events'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on table public.%I from anon, authenticated', table_name);
  end loop;
end;
$$;

drop policy if exists workspaces_read_member on public.workspaces;
create policy workspaces_read_member on public.workspaces for select to authenticated
  using (public.is_workspace_member(id));
drop policy if exists workspaces_create_self on public.workspaces;
create policy workspaces_create_self on public.workspaces for insert to authenticated
  with check (created_by = (select auth.uid()));
drop policy if exists workspaces_update_admin on public.workspaces;
create policy workspaces_update_admin on public.workspaces for update to authenticated
  using (public.is_workspace_admin(id)) with check (public.is_workspace_admin(id));

drop policy if exists memberships_read_member on public.workspace_memberships;
create policy memberships_read_member on public.workspace_memberships for select to authenticated
  using (user_id = (select auth.uid()) or public.is_workspace_member(workspace_id));
drop policy if exists memberships_add_non_owner on public.workspace_memberships;
create policy memberships_add_non_owner on public.workspace_memberships for insert to authenticated
  with check (role <> 'owner' and (role <> 'admin' or public.current_workspace_role(workspace_id) = 'owner') and public.is_workspace_admin(workspace_id));
drop policy if exists memberships_update_non_owner on public.workspace_memberships;
create policy memberships_update_non_owner on public.workspace_memberships for update to authenticated
  using (role <> 'owner' and (role <> 'admin' or public.current_workspace_role(workspace_id) = 'owner') and public.is_workspace_admin(workspace_id))
  with check (role <> 'owner' and (role <> 'admin' or public.current_workspace_role(workspace_id) = 'owner') and public.is_workspace_admin(workspace_id));
drop policy if exists memberships_remove_non_owner on public.workspace_memberships;
create policy memberships_remove_non_owner on public.workspace_memberships for delete to authenticated
  using (role <> 'owner' and (role <> 'admin' or public.current_workspace_role(workspace_id) = 'owner') and public.is_workspace_admin(workspace_id));

drop policy if exists projects_read_member on public.projects;
create policy projects_read_member on public.projects for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists projects_edit on public.projects;
create policy projects_edit on public.projects for all to authenticated
  using (public.can_edit_workspace(workspace_id)) with check (public.can_edit_workspace(workspace_id));
drop policy if exists surveys_read_member on public.surveys;
create policy surveys_read_member on public.surveys for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists surveys_edit on public.surveys;
create policy surveys_edit on public.surveys for all to authenticated
  using (public.can_edit_workspace(workspace_id)) with check (public.can_edit_workspace(workspace_id));
drop policy if exists survey_questions_read_member on public.survey_questions;
create policy survey_questions_read_member on public.survey_questions for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists survey_questions_edit on public.survey_questions;
create policy survey_questions_edit on public.survey_questions for all to authenticated
  using (public.can_edit_workspace(workspace_id)) with check (public.can_edit_workspace(workspace_id));
drop policy if exists survey_publications_read_member on public.survey_publications;
create policy survey_publications_read_member on public.survey_publications for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists survey_responses_read_editor on public.survey_responses;
create policy survey_responses_read_editor on public.survey_responses for select to authenticated using (public.can_edit_workspace(workspace_id));

drop policy if exists datasets_read_member on public.datasets;
create policy datasets_read_member on public.datasets for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists datasets_edit on public.datasets;
create policy datasets_edit on public.datasets for all to authenticated
  using (public.can_edit_workspace(workspace_id)) with check (public.can_edit_workspace(workspace_id));
drop policy if exists dataset_versions_read_member on public.dataset_versions;
create policy dataset_versions_read_member on public.dataset_versions for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists ingestion_jobs_read_member on public.ingestion_jobs;
create policy ingestion_jobs_read_member on public.ingestion_jobs for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists governance_reviews_read_member on public.governance_reviews;
create policy governance_reviews_read_member on public.governance_reviews for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists governance_decisions_read_member on public.governance_decisions;
create policy governance_decisions_read_member on public.governance_decisions for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists analysis_runs_read_member on public.analysis_runs;
create policy analysis_runs_read_member on public.analysis_runs for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists analysis_artifacts_read_editor on public.analysis_artifacts;
create policy analysis_artifacts_read_editor on public.analysis_artifacts for select to authenticated using (public.can_edit_workspace(workspace_id));
drop policy if exists copilot_conversations_read_editor on public.copilot_conversations;
create policy copilot_conversations_read_editor on public.copilot_conversations for select to authenticated using (public.can_edit_workspace(workspace_id));
drop policy if exists copilot_messages_read_editor on public.copilot_messages;
create policy copilot_messages_read_editor on public.copilot_messages for select to authenticated using (public.can_edit_workspace(workspace_id));
drop policy if exists copilot_citations_read_editor on public.copilot_citations;
create policy copilot_citations_read_editor on public.copilot_citations for select to authenticated using (public.can_edit_workspace(workspace_id));

drop policy if exists watch_sources_read_member on public.watch_sources;
create policy watch_sources_read_member on public.watch_sources for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists watch_sources_edit on public.watch_sources;
create policy watch_sources_edit on public.watch_sources for all to authenticated
  using (public.can_edit_workspace(workspace_id)) with check (public.can_edit_workspace(workspace_id));
drop policy if exists watch_runs_read_member on public.watch_runs;
create policy watch_runs_read_member on public.watch_runs for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists watch_items_read_editor on public.watch_items;
create policy watch_items_read_editor on public.watch_items for select to authenticated using (public.can_edit_workspace(workspace_id));
drop policy if exists embedding_references_read_member on public.embedding_references;
create policy embedding_references_read_member on public.embedding_references for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists lineage_edges_read_member on public.lineage_edges;
create policy lineage_edges_read_member on public.lineage_edges for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists audit_events_read_admin on public.audit_events;
create policy audit_events_read_admin on public.audit_events for select to authenticated using (public.is_workspace_admin(workspace_id));

-- Droits minimums : les écritures pilotées par les services restent serveur-only.
grant usage on schema public to authenticated;
grant select, insert on public.workspaces to authenticated;
grant update (name, slug, settings) on public.workspaces to authenticated;
grant select, insert, update, delete on public.workspace_memberships to authenticated;
grant select, insert, update, delete on public.projects, public.surveys, public.survey_questions,
  public.datasets, public.watch_sources to authenticated;
grant select on public.survey_publications, public.survey_responses, public.dataset_versions,
  public.ingestion_jobs, public.governance_reviews, public.governance_decisions,
  public.analysis_runs, public.analysis_artifacts, public.copilot_conversations,
  public.copilot_messages, public.copilot_citations, public.watch_runs, public.watch_items,
  public.embedding_references, public.lineage_edges, public.audit_events to authenticated;

revoke all on function public.current_workspace_role(uuid) from public, anon;
revoke all on function public.is_workspace_member(uuid) from public, anon;
revoke all on function public.can_edit_workspace(uuid) from public, anon;
revoke all on function public.is_workspace_admin(uuid) from public, anon;
revoke all on function public.add_workspace_owner_membership() from public, anon, authenticated;
revoke all on function public.reject_audit_event_mutation() from public, anon, authenticated;
grant execute on function public.current_workspace_role(uuid) to authenticated;
grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.can_edit_workspace(uuid) to authenticated;
grant execute on function public.is_workspace_admin(uuid) to authenticated;
