create table af_app_state.member_news(
 singleton boolean primary key default true check(singleton),
 revision integer not null default 1,
 items jsonb not null
);
alter table af_app_state.member_news enable row level security;
revoke all on af_app_state.member_news from public,anon,authenticated;
insert into af_app_state.member_news(items) values ('[{"title":"Mangue séchée","body":"Le produit disponible sur la Marketplace"}]');

create function public.af_member_news() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or (public.af_is_admin() is not true and not exists(
 select 1 from public.afriflow_market_profiles p where p.user_id=auth.uid() and p.access_mode='shareholder_approved'
 )) then raise insufficient_privilege; end if;
 return (select jsonb_build_object('items',items,'revision',revision) from af_app_state.member_news);
end $$;

create function public.af_save_member_news(p_revision integer,p_items jsonb) returns integer language plpgsql security definer set search_path='' as $$
declare item jsonb; rev integer;
begin
 if auth.uid() is null or public.af_is_admin() is not true then raise insufficient_privilege; end if;
 if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)>8 then raise exception 'invalid list'; end if;
 for item in select value from jsonb_array_elements(p_items) loop
   if jsonb_typeof(item->'title') is distinct from 'string' or jsonb_typeof(item->'body') is distinct from 'string'
   or length(item->>'title') not between 1 and 55 or length(item->>'body') not between 1 and 180
   or (item->>'title') !~ '[^[:space:]]' or (item->>'body') !~ '[^[:space:]]'
   or item - 'title' - 'body' <> '{}'::jsonb then raise exception 'invalid announcement'; end if;
 end loop;
 update af_app_state.member_news set items=p_items,revision=revision+1 where revision=p_revision returning revision into rev;
 if rev is null then raise exception 'revision_conflict'; end if;
 return rev;
end $$;
revoke all on function public.af_member_news(),public.af_save_member_news(integer,jsonb) from public,anon,authenticated;
grant execute on function public.af_member_news(),public.af_save_member_news(integer,jsonb) to authenticated;
