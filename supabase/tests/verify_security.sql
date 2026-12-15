-- Run after applying all Nexora migrations. Any failure raises an exception.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='nexora_campaign_attempts'
      and column_name in ('score','max_score','correct_count')
  ) then raise exception 'Participant scores must not be stored in public attempt rows.'; end if;

  if not exists (
    select 1 from information_schema.tables
    where table_schema='private' and table_name='campaign_answer_keys'
  ) then raise exception 'Private answer key table is missing.'; end if;

  if not exists (
    select 1 from information_schema.tables
    where table_schema='private' and table_name='campaign_attempt_results'
  ) then raise exception 'Private attempt results table is missing.'; end if;

  if has_table_privilege('anon','private.campaign_answer_keys','select')
     or has_table_privilege('authenticated','private.campaign_answer_keys','select')
     or has_table_privilege('anon','private.campaign_attempt_results','select')
     or has_table_privilege('authenticated','private.campaign_attempt_results','select')
  then raise exception 'Client roles must not directly read private answer keys or scores.'; end if;

  if not exists (
    select 1 from pg_indexes
    where schemaname='public' and tablename='nexora_campaign_attempts'
      and indexdef ilike '%unique%campaign_id%participant_id%'
  ) then raise exception 'One-attempt-per-account unique index is missing.'; end if;

  if exists (
    select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname like 'nexora_%' and c.relkind='r' and not c.relrowsecurity
  ) then raise exception 'A Nexora public table has RLS disabled.'; end if;

  if not exists (
    select 1 from pg_constraint con
    join pg_class c on c.oid=con.conrelid
    join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='nexora_profiles'
      and con.conname='nexora_profiles_stranger_message_policy_check'
      and pg_get_constraintdef(con.oid) ilike '%requests%'
  ) then raise exception 'The profile messaging policy constraint must allow message requests.'; end if;

  if not exists (
    select 1 from information_schema.tables
    where table_schema='public' and table_name='nexora_question_bank_items'
  ) or not exists (
    select 1 from information_schema.tables
    where table_schema='private' and table_name='nexora_question_bank_answer_keys'
  ) then raise exception 'Creator question bank tables are missing.'; end if;

  if not exists (
    select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relname='nexora_question_bank_items' and c.relrowsecurity
  ) or not exists (
    select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='private' and c.relname='nexora_question_bank_answer_keys' and c.relrowsecurity
  ) then raise exception 'Creator question bank tables must have RLS enabled.'; end if;

  if has_table_privilege('anon','public.nexora_question_bank_items','select')
     or has_table_privilege('authenticated','public.nexora_question_bank_items','select')
     or has_table_privilege('anon','public.nexora_question_bank_items','insert')
     or has_table_privilege('authenticated','public.nexora_question_bank_items','insert')
     or has_table_privilege('anon','private.nexora_question_bank_answer_keys','select')
     or has_table_privilege('authenticated','private.nexora_question_bank_answer_keys','select')
  then raise exception 'Question bank tables must not be directly readable or writable by client roles.'; end if;

  if has_function_privilege('anon','public.list_question_bank_items(text,text)','execute')
     or not has_function_privilege('authenticated','public.list_question_bank_items(text,text)','execute')
     or has_function_privilege('anon','public.save_question_bank_item(jsonb)','execute')
     or not has_function_privilege('authenticated','public.save_question_bank_item(jsonb)','execute')
     or has_function_privilege('anon','public.delete_question_bank_item(uuid)','execute')
     or not has_function_privilege('authenticated','public.delete_question_bank_item(uuid)','execute')
  then raise exception 'Question bank RPC grants are not restricted to authenticated users.'; end if;

  if exists (
    select 1 from pg_constraint con
    join pg_class c on c.oid=con.conrelid
    join pg_namespace n on n.oid=c.relnamespace
    join unnest(con.conkey) with ordinality k(attnum,ord) on true
    join pg_attribute a on a.attrelid=c.oid and a.attnum=k.attnum
    where con.contype='f'
      and ((n.nspname='public' and c.relname like 'nexora_%') or n.nspname='private')
      and not exists (
        select 1 from pg_index i
        where i.indrelid=c.oid and i.indisvalid and i.indkey[0]=a.attnum
      )
  ) then raise exception 'A Nexora foreign key is missing a leading-column index.'; end if;

  if exists (
    select tablename from pg_policies
    where schemaname='public'
      and tablename in ('nexora_friend_group_members','nexora_friend_groups','nexora_profile_interests')
      and cmd='SELECT'
    group by tablename having count(*) > 1
  ) then raise exception 'Overlapping Nexora SELECT policies remain.'; end if;
end $$;
