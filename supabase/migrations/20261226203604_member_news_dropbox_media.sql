-- Add private Dropbox media references; preserve existing announcements.
-- Keep existing carousel rows, legacy images/GIFs, revisions and receipt trigger intact.
-- New JPEG/GIF, MP4, MP3 and M4A files are stored privately in Dropbox.
create table af_app_state.member_news_media(
 id uuid primary key,
 mime text not null check(mime in ('video/mp4','audio/mpeg','audio/mp4','image/jpeg','image/gif')),
 size integer not null check(size>0 and size<=case when mime='video/mp4' then 12582912 when mime='image/jpeg' then 2097152 when mime='image/gif' then 3145728 else 8388608 end),
 content_hash text not null check(content_hash ~ '^[0-9a-f]{64}$'),
 created_at timestamptz not null default now()
);
alter table af_app_state.member_news_media enable row level security;
revoke all on af_app_state.member_news_media from public,anon,authenticated;

-- Only the trusted Edge Function can register an uploaded blob. It never accepts a Dropbox path from a client.
create function public.af_register_news_media(p_id uuid,p_mime text,p_size integer,p_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 insert into af_app_state.member_news_media(id,mime,size,content_hash) values(p_id,p_mime,p_size,p_hash);
 return jsonb_build_object('id',p_id,'mime',p_mime,'size',p_size);
end $$;
revoke all on function public.af_register_news_media(uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.af_register_news_media(uuid,text,integer,text) to service_role;

-- Every download rechecks authorization and the currently published list.
create function public.af_news_media_info(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or (public.af_is_admin() is not true and not exists(
   select 1 from public.afriflow_market_profiles p where p.user_id=auth.uid() and p.access_mode='shareholder_approved'
 )) then raise insufficient_privilege; end if;
 select jsonb_build_object('id',m.id,'mime',m.mime,'size',m.size,'hash',m.content_hash) into result
 from af_app_state.member_news_media m
 where m.id=p_id and exists(
   select 1 from af_app_state.member_news n cross join lateral jsonb_array_elements(n.items) i(v)
   where i.v->'media'->>'id'=m.id::text
 );
 return result;
end $$;
revoke all on function public.af_news_media_info(uuid) from public,anon,authenticated;
grant execute on function public.af_news_media_info(uuid) to authenticated;

create or replace function public.af_save_member_news(p_revision integer,p_items jsonb) returns integer language plpgsql security definer set search_path='' as $$
declare item jsonb; rev integer;
begin
 if auth.uid() is null or public.af_is_admin() is not true then raise insufficient_privilege; end if;
 if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)>8 then raise exception 'invalid list'; end if;
 for item in select value from jsonb_array_elements(p_items) loop
   if jsonb_typeof(item->'title') is distinct from 'string' or jsonb_typeof(item->'body') is distinct from 'string'
   or length(item->>'title')>55 or length(item->>'body')>180
   or item - 'title' - 'body' - 'image' - 'target' - 'media' <> '{}'::jsonb
   or (item ? 'target' and (jsonb_typeof(item->'target') <> 'string' or item->>'target' not in ('market','documents','treasury','direction','messages')))
   then raise exception 'invalid announcement'; end if;
   if item ? 'media' then
     if item ? 'image' or jsonb_typeof(item->'media') is distinct from 'object'
       or not exists(select 1 from af_app_state.member_news_media m
         where item->'media'=jsonb_build_object('id',m.id,'mime',m.mime,'size',m.size))
     then raise exception 'invalid media'; end if;
   elsif item ? 'image' then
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

