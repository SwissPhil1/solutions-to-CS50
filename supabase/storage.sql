-- Run once in Supabase SQL editor after creating the project.

-- Storage bucket for uploaded chapter PDFs (private).
insert into storage.buckets (id, name, public)
values ('chapters', 'chapters', false)
on conflict (id) do nothing;

-- Each user can read/write only their own objects under <user_id>/...
create policy "chapters read own"
  on storage.objects for select
  using (
    bucket_id = 'chapters'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "chapters insert own"
  on storage.objects for insert
  with check (
    bucket_id = 'chapters'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "chapters update own"
  on storage.objects for update
  using (
    bucket_id = 'chapters'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "chapters delete own"
  on storage.objects for delete
  using (
    bucket_id = 'chapters'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
