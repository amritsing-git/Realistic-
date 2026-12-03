-- ALYREN product photo storage + multi-photo gallery setup
-- Run once in Supabase Dashboard > SQL Editor. Safe to run again.

alter table public.products
  add column if not exists image_urls jsonb not null default '[]'::jsonb;

update public.products
set image_urls = jsonb_build_array(image_url)
where image_url is not null
  and image_url <> ''
  and (image_urls is null or image_urls = '[]'::jsonb);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "ALYREN product photos public view" on storage.objects;
create policy "ALYREN product photos public view"
on storage.objects for select
using (bucket_id = 'product-images');

drop policy if exists "ALYREN owners upload own product photos" on storage.objects;
create policy "ALYREN owners upload own product photos"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'product-images'
  and split_part(name, '/', 1) = auth.uid()::text
);

drop policy if exists "ALYREN owners update own product photos" on storage.objects;
create policy "ALYREN owners update own product photos"
on storage.objects for update to authenticated
using (bucket_id = 'product-images' and split_part(name, '/', 1) = auth.uid()::text)
with check (bucket_id = 'product-images' and split_part(name, '/', 1) = auth.uid()::text);

drop policy if exists "ALYREN owners delete own product photos" on storage.objects;
create policy "ALYREN owners delete own product photos"
on storage.objects for delete to authenticated
using (bucket_id = 'product-images' and split_part(name, '/', 1) = auth.uid()::text);
