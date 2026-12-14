begin;

alter table public.wishes drop constraint if exists wishes_message_check;
alter table public.wishes drop constraint if exists wishes_message_word_limit_check;
alter table public.wishes add constraint wishes_message_word_limit_check check (
  char_length(trim(regexp_replace(message, '[[:space:]]+', ' ', 'g'))) > 0
  and cardinality(regexp_split_to_array(trim(regexp_replace(message, '[[:space:]]+', ' ', 'g')), ' ')) <= 5000
);

commit;
