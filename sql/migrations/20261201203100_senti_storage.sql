-- SentiMind Analytics — buckets privés et contrôle d'accès objet.
-- Tous les fichiers sont privés et rangés sous <workspace-uuid>/<ressource>/<fichier>.

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('source-datasets', 'source-datasets', false, 262144000),
  ('survey-attachments', 'survey-attachments', false, 26214400),
  ('analysis-exports', 'analysis-exports', false, 104857600),
  ('audit-evidence', 'audit-evidence', false, 104857600)
on conflict (id) do nothing;

do $$
begin
  if exists (
    select 1
    from storage.buckets b
    join (values
      ('source-datasets', 262144000),
      ('survey-attachments', 26214400),
      ('analysis-exports', 104857600),
      ('audit-evidence', 104857600)
    ) as expected(id, file_size_limit) on expected.id = b.id
    where b.public is true or b.file_size_limit is distinct from expected.file_size_limit
  ) then
    raise exception 'Un bucket SentiMind existant est public ou a une limite inattendue; corriger sa configuration avant de poursuivre.';
  end if;
end;
$$;

create or replace function public.storage_path_workspace_id(object_name text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  parts text[];
begin
  parts := storage.foldername(object_name);
  if coalesce(parts[1], '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return null;
  end if;
  return parts[1]::uuid;
exception when others then
  return null;
end;
$$;

revoke all on function public.storage_path_workspace_id(text) from public, anon;
grant execute on function public.storage_path_workspace_id(text) to authenticated;

drop policy if exists sentimind_source_read_editor on storage.objects;
create policy sentimind_source_read_editor on storage.objects for select to authenticated
  using (bucket_id = 'source-datasets' and public.can_edit_workspace(public.storage_path_workspace_id(name)));
drop policy if exists sentimind_source_add_editor on storage.objects;
create policy sentimind_source_add_editor on storage.objects for insert to authenticated
  with check (bucket_id = 'source-datasets' and public.can_edit_workspace(public.storage_path_workspace_id(name)));
drop policy if exists sentimind_source_update_editor on storage.objects;
create policy sentimind_source_update_editor on storage.objects for update to authenticated
  using (bucket_id = 'source-datasets' and public.can_edit_workspace(public.storage_path_workspace_id(name)))
  with check (bucket_id = 'source-datasets' and public.can_edit_workspace(public.storage_path_workspace_id(name)));
drop policy if exists sentimind_source_delete_editor on storage.objects;
create policy sentimind_source_delete_editor on storage.objects for delete to authenticated
  using (bucket_id = 'source-datasets' and public.can_edit_workspace(public.storage_path_workspace_id(name)));

drop policy if exists sentimind_survey_files_read_editor on storage.objects;
create policy sentimind_survey_files_read_editor on storage.objects for select to authenticated
  using (bucket_id = 'survey-attachments' and public.can_edit_workspace(public.storage_path_workspace_id(name)));
drop policy if exists sentimind_survey_files_add_editor on storage.objects;
create policy sentimind_survey_files_add_editor on storage.objects for insert to authenticated
  with check (bucket_id = 'survey-attachments' and public.can_edit_workspace(public.storage_path_workspace_id(name)));
drop policy if exists sentimind_survey_files_update_editor on storage.objects;
create policy sentimind_survey_files_update_editor on storage.objects for update to authenticated
  using (bucket_id = 'survey-attachments' and public.can_edit_workspace(public.storage_path_workspace_id(name)))
  with check (bucket_id = 'survey-attachments' and public.can_edit_workspace(public.storage_path_workspace_id(name)));
drop policy if exists sentimind_survey_files_delete_editor on storage.objects;
create policy sentimind_survey_files_delete_editor on storage.objects for delete to authenticated
  using (bucket_id = 'survey-attachments' and public.can_edit_workspace(public.storage_path_workspace_id(name)));

drop policy if exists sentimind_exports_read_member on storage.objects;
create policy sentimind_exports_read_member on storage.objects for select to authenticated
  using (bucket_id = 'analysis-exports' and public.is_workspace_member(public.storage_path_workspace_id(name)));
drop policy if exists sentimind_audit_evidence_read_admin on storage.objects;
create policy sentimind_audit_evidence_read_admin on storage.objects for select to authenticated
  using (bucket_id = 'audit-evidence' and public.is_workspace_admin(public.storage_path_workspace_id(name)));

-- Aucun client authentifié ne peut écrire les exports, résultats, citations ou preuves d'audit :
-- ces fichiers sont produits par une Edge Function / un service backend autorisé.
