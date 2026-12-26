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
       or not (
         (left(item->>'image',27)='data:image/jpeg;base64,/9j/'
          and substring(item->>'image' from 24) !~ '[^a-zA-Z0-9+/=]'
          and right(encode(decode(substring(item->>'image' from 24),'base64'),'hex'),4)='ffd9')
         or (left(item->>'image',30) in ('data:image/gif;base64,R0lGODlh','data:image/gif;base64,R0lGODdh')
          and substring(item->>'image' from 23) !~ '[^a-zA-Z0-9+/=]'
          and octet_length(decode(substring(item->>'image' from 23),'base64')) between 14 and 95000
          and right(encode(decode(substring(item->>'image' from 23),'base64'),'hex'),2)='3b')
       )
     then raise exception 'invalid image'; end if;
   elsif concat(item->>'title',item->>'body') !~ '[^[:space:]]' then raise exception 'empty announcement';
   end if;
 end loop;
 update af_app_state.member_news set items=p_items,revision=revision+1 where revision=p_revision returning revision into rev;
 if rev is null then raise exception 'revision_conflict'; end if;
 return rev;
end $$;

