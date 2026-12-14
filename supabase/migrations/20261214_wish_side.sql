alter table public.wishes
  add column if not exists side text check (side in ('Nhà trai', 'Nhà gái'));

notify pgrst, 'reload schema';
