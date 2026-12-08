-- PIC untuk naskah iklan (dialog "Buat naskah"). Opsional.
alter table public.ad_scripts add column if not exists pic_id uuid references public.profiles(id) on delete set null;
