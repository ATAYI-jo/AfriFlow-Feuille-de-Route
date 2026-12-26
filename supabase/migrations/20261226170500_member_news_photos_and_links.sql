create or replace function public.af_save_member_news(p_revision integer,p_items jsonb) returns integer language plpgsql security definer set search_path='' as $$
declare item jsonb; rev integer;
begin
 if auth.uid() is null or public.af_is_admin() is not true then raise insufficient_privilege; end if;
 if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)>8 then raise exception 'invalid list'; end if;
 for item in select value from jsonb_array_elements(p_items) loop
   if jsonb_typeof(item->'title') is distinct from 'string' or jsonb_typeof(item->'body') is distinct from 'string'
   or length(item->>'title')>55 or length(item->>'body')>180
   or item - 'title' - 'body' - 'image' - 'target' <> '{}'::jsonb
   or (item ? 'target' and (jsonb_typeof(item->'target') <> 'string' or item->>'target' not in ('market','documents','treasury','direction','messages')))
   then raise exception 'invalid announcement'; end if;
   if item ? 'image' then
     if jsonb_typeof(item->'image') <> 'string' or length(item->>'image')>128000
       or left(item->>'image',27)<>'data:image/jpeg;base64,/9j/'
       or substring(item->>'image' from 24) ~ '[^a-zA-Z0-9+/=]'
       or right(encode(decode(substring(item->>'image' from 24),'base64'),'hex'),4)<>'ffd9'
     then raise exception 'invalid image'; end if;
   elsif concat(item->>'title',item->>'body') !~ '[^[:space:]]' then raise exception 'empty announcement';
   end if;
 end loop;
 update af_app_state.member_news set items=p_items,revision=revision+1 where revision=p_revision returning revision into rev;
 if rev is null then raise exception 'revision_conflict'; end if;
 return rev;
end $$;

create function public.af_member_news_since(p_revision integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 result := public.af_member_news();
 if (result->>'revision')::integer=p_revision then return jsonb_build_object('revision',p_revision); end if;
 return result;
end $$;
revoke all on function public.af_member_news_since(integer) from public,anon,authenticated;
grant execute on function public.af_member_news_since(integer) to authenticated;
