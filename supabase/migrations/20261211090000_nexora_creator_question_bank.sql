-- Creator-owned reusable questions. Answer keys stay in the non-exposed private schema.
create table if not exists public.nexora_question_bank_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.nexora_profiles(id) on delete cascade,
  prompt text not null check (char_length(trim(prompt)) between 1 and 500),
  question_type text not null check (question_type in ('single_choice','multiple_select','true_false','short_text')),
  options jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  points integer not null default 1 check (points between 1 and 100),
  category text not null default 'General knowledge' check (char_length(trim(category)) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists nexora_question_bank_owner_updated_idx
  on public.nexora_question_bank_items(owner_id, updated_at desc);

create table if not exists private.nexora_question_bank_answer_keys (
  item_id uuid primary key references public.nexora_question_bank_items(id) on delete cascade,
  correct_options jsonb not null check (jsonb_typeof(correct_options) = 'array')
);

alter table public.nexora_question_bank_items enable row level security;
alter table private.nexora_question_bank_answer_keys enable row level security;
revoke all on public.nexora_question_bank_items from public, anon, authenticated;
revoke all on private.nexora_question_bank_answer_keys from public, anon, authenticated;
grant usage on schema private to authenticated;

create or replace function private.list_question_bank_items(
  p_search text default null,
  p_category text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_items jsonb;
  v_search text := nullif(trim(p_search), '');
  v_category text := nullif(trim(p_category), '');
begin
  if v_user is null then raise exception 'Authentication required.'; end if;
  if v_search is not null and char_length(v_search) > 80 then raise exception 'Search text is too long.'; end if;
  if v_category is not null and char_length(v_category) > 60 then raise exception 'Category filter is too long.'; end if;

  select coalesce(jsonb_agg(item_data order by updated_at desc), '[]'::jsonb)
  into v_items
  from (
    select
      jsonb_build_object(
        'id', item.id,
        'prompt', item.prompt,
        'type', item.question_type,
        'points', item.points,
        'category', item.category,
        'options', item.options,
        'correct', answer.correct_options,
        'created_at', item.created_at,
        'updated_at', item.updated_at
      ) as item_data,
      item.updated_at
    from public.nexora_question_bank_items item
    join private.nexora_question_bank_answer_keys answer on answer.item_id = item.id
    where item.owner_id = v_user
      and (v_search is null or item.prompt ilike '%' || v_search || '%')
      and (v_category is null or item.category = v_category)
    order by item.updated_at desc
    limit 50
  ) saved_items;

  return v_items;
end;
$$;
revoke all on function private.list_question_bank_items(text,text) from public, anon, authenticated;
grant execute on function private.list_question_bank_items(text,text) to authenticated;

create or replace function public.list_question_bank_items(
  p_search text default null,
  p_category text default null
)
returns jsonb
language sql
security invoker
set search_path = ''
as $$ select private.list_question_bank_items(p_search, p_category); $$;
revoke all on function public.list_question_bank_items(text,text) from public, anon, authenticated;
grant execute on function public.list_question_bank_items(text,text) to authenticated;

create or replace function private.save_question_bank_item(p_item jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_item_id uuid := nullif(p_item->>'id', '')::uuid;
  v_prompt text := trim(coalesce(p_item->>'prompt', ''));
  v_type text := p_item->>'type';
  v_options jsonb := coalesce(p_item->'options', '[]'::jsonb);
  v_correct jsonb := coalesce(p_item->'correct', '[]'::jsonb);
  v_points integer := coalesce(nullif(p_item->>'points', '')::integer, 1);
  v_category text := coalesce(nullif(trim(p_item->>'category'), ''), 'General knowledge');
  v_option_count integer;
  v_correct_count integer;
begin
  if v_user is null then raise exception 'Authentication required.'; end if;
  if p_item is null or jsonb_typeof(p_item) is distinct from 'object' then raise exception 'Question details are required.'; end if;
  if char_length(v_prompt) < 1 or char_length(v_prompt) > 500 then raise exception 'Question prompt must be 1–500 characters.'; end if;
  if v_type is null or v_type not in ('single_choice','multiple_select','true_false','short_text') then raise exception 'Unsupported question type.'; end if;
  if v_points < 1 or v_points > 100 then raise exception 'Points must be between 1 and 100.'; end if;
  if char_length(v_category) > 60 then raise exception 'Category must be 60 characters or fewer.'; end if;
  if jsonb_typeof(v_options) <> 'array' then raise exception 'Question options must be a list.'; end if;
  if jsonb_typeof(v_correct) <> 'array' then raise exception 'Accepted answers must be a list.'; end if;

  v_option_count := jsonb_array_length(v_options);
  v_correct_count := jsonb_array_length(v_correct);
  if v_type = 'short_text' then
    if v_option_count <> 0 or v_correct_count <> 1
      or jsonb_typeof(v_correct->0) <> 'string'
      or char_length(trim(v_correct->>0)) < 1
      or char_length(trim(v_correct->>0)) > 200 then
      raise exception 'Short-text questions need one accepted answer up to 200 characters and no options.';
    end if;
  else
    if v_option_count < 2 or v_option_count > 8 then raise exception 'Choice questions need between 2 and 8 options.'; end if;
    if v_correct_count < 1 or v_correct_count > v_option_count then raise exception 'Select one or more accepted options.'; end if;
    if v_type in ('single_choice','true_false') and v_correct_count <> 1 then raise exception 'This question type needs exactly one accepted option.'; end if;
    if v_type = 'true_false' and v_option_count <> 2 then raise exception 'True/False questions need exactly two options.'; end if;
    if exists (
      select 1 from jsonb_array_elements(v_options) as option_value(value)
      where jsonb_typeof(option_value.value) <> 'object'
        or nullif(trim(option_value.value->>'id'), '') is null
        or char_length(option_value.value->>'id') > 64
        or nullif(trim(option_value.value->>'text'), '') is null
        or char_length(option_value.value->>'text') > 120
    ) then raise exception 'Each option needs an identifier and text up to 120 characters.'; end if;
    if (select count(distinct option_value.value->>'id') from jsonb_array_elements(v_options) as option_value(value)) <> v_option_count then
      raise exception 'Option identifiers must be unique.';
    end if;
    if (select count(distinct accepted.value #>> '{}') from jsonb_array_elements(v_correct) as accepted(value)) <> v_correct_count then
      raise exception 'Accepted answer identifiers must be unique.';
    end if;
    if exists (
      select 1 from jsonb_array_elements(v_correct) as accepted(value)
      where jsonb_typeof(accepted.value) <> 'string'
        or not exists (
          select 1 from jsonb_array_elements(v_options) as option_value(value)
          where option_value.value->>'id' = accepted.value #>> '{}'
        )
    ) then raise exception 'Every accepted answer must match an available option.'; end if;
  end if;

  if v_item_id is null and (select count(*) from public.nexora_question_bank_items where owner_id=v_user) >= 500 then
    raise exception 'Question library limit reached.';
  end if;

  if v_item_id is null then
    insert into public.nexora_question_bank_items(owner_id,prompt,question_type,options,points,category)
    values(v_user,v_prompt,v_type,v_options,v_points,v_category)
    returning id into v_item_id;
  else
    update public.nexora_question_bank_items
    set prompt=v_prompt, question_type=v_type, options=v_options, points=v_points, category=v_category, updated_at=now()
    where id=v_item_id and owner_id=v_user;
    if not found then raise exception 'Saved question not found.'; end if;
  end if;

  insert into private.nexora_question_bank_answer_keys(item_id,correct_options)
  values(v_item_id,v_correct)
  on conflict (item_id) do update set correct_options=excluded.correct_options;

  return jsonb_build_object(
    'id',v_item_id,'prompt',v_prompt,'type',v_type,'points',v_points,
    'category',v_category,'options',v_options,'correct',v_correct
  );
end;
$$;
revoke all on function private.save_question_bank_item(jsonb) from public, anon, authenticated;
grant execute on function private.save_question_bank_item(jsonb) to authenticated;

create or replace function public.save_question_bank_item(p_item jsonb)
returns jsonb
language sql
security invoker
set search_path = ''
as $$ select private.save_question_bank_item(p_item); $$;
revoke all on function public.save_question_bank_item(jsonb) from public, anon, authenticated;
grant execute on function public.save_question_bank_item(jsonb) to authenticated;

create or replace function private.delete_question_bank_item(p_item_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Authentication required.'; end if;
  delete from public.nexora_question_bank_items where id=p_item_id and owner_id=v_user;
  return found;
end;
$$;
revoke all on function private.delete_question_bank_item(uuid) from public, anon, authenticated;
grant execute on function private.delete_question_bank_item(uuid) to authenticated;

create or replace function public.delete_question_bank_item(p_item_id uuid)
returns boolean
language sql
security invoker
set search_path = ''
as $$ select private.delete_question_bank_item(p_item_id); $$;
revoke all on function public.delete_question_bank_item(uuid) from public, anon, authenticated;
grant execute on function public.delete_question_bank_item(uuid) to authenticated;
