alter table public.notes
  drop constraint notes_title_check,
  add constraint notes_title_check check (char_length(btrim(title)) <= 120);
