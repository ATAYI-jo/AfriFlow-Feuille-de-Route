-- Only active announcements have receipts. A changed announcement starts fresh.
alter table af_app_state.member_news add column announcement_ids uuid[] not null default '{}';
update af_app_state.member_news n set announcement_ids=array(
  select gen_random_uuid() from jsonb_array_elements(n.items)
);
create table af_app_state.news_receipts (
  announcement uuid not null,
  member uuid not null references auth.users(id) on delete cascade,
  device text not null check(device in ('desktop','mobile','tablet')),
  displayed_at timestamptz,
  opened_at timestamptz,
  primary key (announcement,member,device),
  check (displayed_at is not null or opened_at is not null)
);
alter table af_app_state.news_receipts enable row level security;
revoke all on af_app_state.news_receipts from public,anon,authenticated;

create function af_app_state.sync_announcements() returns trigger
language plpgsql set search_path='' as $$
declare v jsonb; found_id uuid;
begin
  new.announcement_ids:='{}';
  for v in select value from jsonb_array_elements(new.items) loop
    select old.announcement_ids[i] into found_id
      from generate_subscripts(old.announcement_ids,1) as g(i)
      where (old.items->(i-1))=v and not (old.announcement_ids[i]=any(new.announcement_ids))
      order by i limit 1;
    new.announcement_ids:=array_append(new.announcement_ids,coalesce(found_id,gen_random_uuid()));
  end loop;
  delete from af_app_state.news_receipts where not (announcement=any(new.announcement_ids));
  return new;
end $$;
revoke all on function af_app_state.sync_announcements() from public,anon,authenticated;
create trigger af_sync_announcements before update of items on af_app_state.member_news
 for each row execute function af_app_state.sync_announcements();

create function public.af_news_receipt(p_revision integer,p_position integer,p_device text,p_event text)
 returns boolean language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); aid uuid; stamp timestamptz:=clock_timestamp();
begin
 if who is null or public.af_is_admin() is true or not exists(
   select 1 from public.afriflow_market_profiles p where p.user_id=who and p.access_mode='shareholder_approved'
 ) then raise insufficient_privilege; end if;
 if p_event is null or p_event not in ('display','open') or p_device is null or p_device not in ('desktop','mobile','tablet')
 then raise exception 'invalid receipt'; end if;
 select announcement_ids[p_position] into aid from af_app_state.member_news where revision=p_revision for share;
 if aid is null then return false; end if;
 insert into af_app_state.news_receipts as r(announcement,member,device,displayed_at,opened_at)
 values(aid,who,p_device,case when p_event='display' then stamp end,case when p_event='open' then stamp end)
 on conflict (announcement,member,device) do update set
 displayed_at=greatest(r.displayed_at,excluded.displayed_at),opened_at=greatest(r.opened_at,excluded.opened_at);
 return true;
end $$;

create function public.af_admin_news_receipts(p_revision integer,p_position integer)
 returns jsonb language plpgsql stable security definer set search_path='' as $$
declare aid uuid;
begin
 if auth.uid() is null or public.af_is_admin() is not true then raise insufficient_privilege; end if;
 select announcement_ids[p_position] into aid from af_app_state.member_news where revision=p_revision;
 if aid is null then raise exception 'revision_conflict'; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('name',m.label,'devices',m.devices) order by m.label),'[]'::jsonb)
 from (
   select p.user_id, coalesce(nullif(trim(concat_ws(' ',d.first_name,d.last_name)),''),nullif(d.display_name,''),'Membre '||left(p.user_id::text,8)) as label,
   coalesce(jsonb_agg(jsonb_build_object('device',r.device,'display',r.displayed_at,'open',r.opened_at)
      order by greatest(r.displayed_at,r.opened_at) desc) filter(where r.device is not null),'[]'::jsonb) devices
   from public.afriflow_market_profiles p
   left join public.afriflow_member_directory d on d.user_id=p.user_id
   left join af_app_state.news_receipts r on r.member=p.user_id and r.announcement=aid
   where p.access_mode='shareholder_approved' and p.user_id<>auth.uid()
   group by p.user_id,d.first_name,d.last_name,d.display_name
 ) m);
end $$;
revoke all on function public.af_news_receipt(integer,integer,text,text),public.af_admin_news_receipts(integer,integer) from public,anon,authenticated;
grant execute on function public.af_news_receipt(integer,integer,text,text),public.af_admin_news_receipts(integer,integer) to authenticated;
