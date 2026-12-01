-- SentiMind — versions immuables des questionnaires.
-- Migration préparée uniquement : ne pas l’appliquer sans revue et projet de staging.

create table if not exists public.survey_versions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  survey_id uuid not null,
  version integer not null check (version > 0),
  schema_version text not null default '1.0',
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  created_by uuid references auth.users(id) on delete restrict default auth.uid(),
  created_at timestamptz not null default now(),
  unique (survey_id, version),
  unique (id, workspace_id),
  foreign key (survey_id, workspace_id) references public.surveys(id, workspace_id) on delete restrict
);

create index if not exists survey_versions_workspace_survey_idx
  on public.survey_versions(workspace_id, survey_id, version desc);

alter table public.survey_versions enable row level security;
revoke all on table public.survey_versions from anon, authenticated;
create policy survey_versions_read_member on public.survey_versions
  for select to authenticated using (public.is_workspace_member(workspace_id));
create policy survey_versions_add_editor on public.survey_versions
  for insert to authenticated with check (
    public.can_edit_workspace(workspace_id) and created_by = (select auth.uid())
  );

grant select, insert on public.survey_versions to authenticated;

create or replace function public.reject_survey_version_mutation()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'survey_versions are immutable';
end;
$$;
revoke all on function public.reject_survey_version_mutation() from public, anon, authenticated;
drop trigger if exists survey_versions_immutable on public.survey_versions;
create trigger survey_versions_immutable before update or delete on public.survey_versions
  for each row execute function public.reject_survey_version_mutation();
