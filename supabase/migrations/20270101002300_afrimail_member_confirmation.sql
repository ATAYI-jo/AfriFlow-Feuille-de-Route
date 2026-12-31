begin;
-- Existing reservations are preserved; the member must explicitly confirm an unverified pending choice.
alter table public.af_professional_mail_requests add column if not exists member_confirmed_at timestamptz;
CREATE OR REPLACE FUNCTION public.af_professional_onboarding_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid:=auth.uid(); info jsonb; required boolean;
begin
 select s.required into required from public.af_professional_onboarding_settings s where s.singleton;
 select jsonb_build_object('eligible',true,'required',coalesce(required,false),'first',p.first_name,'last',p.last_name,'memberCode',c.code,
 'prefix',r.prefix,'memberConfirmed',r.member_confirmed_at is not null,'memberConfirmationRequired',r.status='pending' and r.member_confirmed_at is null and a.owner_id is null and not exists(select 1 from public.afrimail_accounts any_account where any_account.owner_id=u.id) and r.function_validated_at is null,'declaredFunction',r.declared_function,'functionValidated',r.function_validated_at is not null,
 'status',case when r.prefix is null then null when lower(r.destination)<>lower(u.email) then 'destination_changed' when r.status='mailbox_created' and a.owner_id is null then 'mailbox_unverified' else r.status end,
 'existingPrefix',case when a.owner_id is not null then split_part(a.mailbox,'@',1) end,
 'censeur',exists(select 1 from public.afriflow_state x cross join lateral jsonb_array_elements_text(case when jsonb_typeof(x.value->'censeurs')='array' then x.value->'censeurs' else '[]'::jsonb end) z(email) where x.key='pub:meetcfg' and lower(btrim(z.email))=lower(u.email))) into info
 from auth.users u left join public.afriflow_market_profiles m on m.user_id=u.id
 left join public.afriflow_profiles p on p.user_id=u.id left join public.afriflow_professional_member_codes c on c.user_id=u.id
 left join public.af_professional_mail_requests r on r.owner_id=u.id
 left join public.afrimail_accounts a on a.owner_id=u.id and a.enabled and a.open_id is not null and a.tenant_key is not null and a.mailbox ~ '^[a-z0-9]+([.-][a-z0-9]+)*@afriflow[.]cc[.]cd$'
 where u.id=me and u.email_confirmed_at is not null and u.email is not null and lower(u.email)<>'afriflow.info@gmail.com' and lower(u.email) not like '%@afriflow.cc.cd'
 and u.deleted_at is null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now())
 and (m.access_mode in ('shareholder_approved','collaborator') or exists(select 1 from public.afriflow_admins d where lower(btrim(d.email))=lower(btrim(u.email))));
 return coalesce(info,jsonb_build_object('eligible',false,'required',false));
end $function$;
CREATE OR REPLACE FUNCTION public.af_professional_onboarding_reserve(p_prefix text, p_function text, p_consent boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid:=auth.uid(); info jsonb; dest text; inserted text; stage text; part text;
 reserved constant text[]:=array['afriflow','contact','admin','administrator','support','info','postmaster','abuse','security','root','direction','secretariat','tresorerie','noreply','no-reply','webmaster','censeur'];
begin
 info:=public.af_professional_onboarding_status();
 if coalesce((info->>'eligible')::boolean,false)=false or p_consent is distinct from true or p_prefix is null or p_function is null then return null; end if;
 -- Normalize only ASCII email prefixes; custom aliases are case-insensitive.
 p_prefix:=lower(btrim(p_prefix));p_function:=btrim(p_function);
 if length(p_prefix) not between 3 and 40 or p_prefix !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(p_function) not between 2 and 120 or p_function ~ '[[:cntrl:]]' or p_function !~ '[[:alpha:]]' then return null;end if;
 if p_prefix=any(reserved) then return null; end if;
 foreach part in array regexp_split_to_array(p_prefix,'[.-]') loop
  if part=any(reserved) and part<>'censeur' then return null; end if;
 end loop;
 if p_prefix ~ '(^|[.-])censeur([.-]|$)' and (coalesce((info->>'censeur')::boolean,false)=false or p_prefix<>regexp_replace(lower(normalize(coalesce(info->>'first',''),NFD)),'[^a-z0-9]','','g')||'.'||regexp_replace(lower(normalize(coalesce(info->>'last',''),NFD)),'[^a-z0-9]','','g')||'.censeur') then return null;end if;
 -- Existing assigned addresses are immutable and can never be taken by another owner.
 if info->>'existingPrefix' is not null and p_prefix<>info->>'existingPrefix' then return null;end if;
 if exists(select 1 from public.afrimail_accounts a where lower(a.mailbox)=p_prefix||'@afriflow.cc.cd' and a.owner_id<>me) then return null;end if;
 if exists(select 1 from public.afrimail_accounts a where a.owner_id=me) and info->>'existingPrefix' is null then return null;end if;
 select lower(btrim(email)) into dest from auth.users where id=me and email_confirmed_at is not null;
 if dest is null then return null;end if;
 stage:=case when info->>'existingPrefix'=p_prefix then 'mailbox_created' else 'pending' end;
 insert into public.af_professional_mail_requests as request(owner_id,prefix,destination,declared_function,status,member_confirmed_at) values(me,p_prefix,dest,p_function,stage,now())
 on conflict(owner_id) do update set prefix=excluded.prefix,destination=excluded.destination,declared_function=excluded.declared_function,consented_at=now(),member_confirmed_at=now()
 where request.status='pending' and request.function_validated_at is null
 and not exists(select 1 from public.afrimail_accounts a where a.owner_id=me)
 returning prefix into inserted;
 if inserted is null then
  if exists(select 1 from public.af_professional_mail_requests r where r.owner_id=me and r.prefix=p_prefix and r.declared_function=p_function and lower(r.destination)=dest) then return public.af_professional_onboarding_status(); end if;
  return null;
 end if;
 return public.af_professional_onboarding_status();
exception when unique_violation then return null;
end $function$;
CREATE OR REPLACE FUNCTION public.af_professional_onboarding_reserve_contact(p_prefix text, p_function text, p_consent boolean, p_phone text, p_country text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid:=auth.uid(); info jsonb; contact text; country text; dest text;
begin
 if me is null or length(coalesce(p_phone,''))>40 or length(coalesce(p_country,''))>8 then return null;end if;
 contact:=nullif(regexp_replace(coalesce(p_phone,''),'[[:space:]().-]','','g'),'');
 country:=nullif(upper(btrim(coalesce(p_country,''))),'');
 -- Geographic country calling codes, from Google libphonenumber (Apache-2.0).
 if contact is not null and (contact !~ '^\+[1-9][0-9]{7,14}$' or country is null or not ('{"AC":"247","AD":"376","AE":"971","AF":"93","AG":"1","AI":"1","AL":"355","AM":"374","AO":"244","AR":"54","AS":"1","AT":"43","AU":"61","AW":"297","AX":"358","AZ":"994","BA":"387","BB":"1","BD":"880","BE":"32","BF":"226","BG":"359","BH":"973","BI":"257","BJ":"229","BL":"590","BM":"1","BN":"673","BO":"591","BQ":"599","BR":"55","BS":"1","BT":"975","BW":"267","BY":"375","BZ":"501","CA":"1","CC":"61","CD":"243","CF":"236","CG":"242","CH":"41","CI":"225","CK":"682","CL":"56","CM":"237","CN":"86","CO":"57","CR":"506","CU":"53","CV":"238","CW":"599","CX":"61","CY":"357","CZ":"420","DE":"49","DJ":"253","DK":"45","DM":"1","DO":"1","DZ":"213","EC":"593","EE":"372","EG":"20","EH":"212","ER":"291","ES":"34","ET":"251","FI":"358","FJ":"679","FK":"500","FM":"691","FO":"298","FR":"33","GA":"241","GB":"44","GD":"1","GE":"995","GF":"594","GG":"44","GH":"233","GI":"350","GL":"299","GM":"220","GN":"224","GP":"590","GQ":"240","GR":"30","GT":"502","GU":"1","GW":"245","GY":"592","HK":"852","HN":"504","HR":"385","HT":"509","HU":"36","ID":"62","IE":"353","IL":"972","IM":"44","IN":"91","IO":"246","IQ":"964","IR":"98","IS":"354","IT":"39","JE":"44","JM":"1","JO":"962","JP":"81","KE":"254","KG":"996","KH":"855","KI":"686","KM":"269","KN":"1","KP":"850","KR":"82","KW":"965","KY":"1","KZ":"7","LA":"856","LB":"961","LC":"1","LI":"423","LK":"94","LR":"231","LS":"266","LT":"370","LU":"352","LV":"371","LY":"218","MA":"212","MC":"377","MD":"373","ME":"382","MF":"590","MG":"261","MH":"692","MK":"389","ML":"223","MM":"95","MN":"976","MO":"853","MP":"1","MQ":"596","MR":"222","MS":"1","MT":"356","MU":"230","MV":"960","MW":"265","MX":"52","MY":"60","MZ":"258","NA":"264","NC":"687","NE":"227","NF":"672","NG":"234","NI":"505","NL":"31","NO":"47","NP":"977","NR":"674","NU":"683","NZ":"64","OM":"968","PA":"507","PE":"51","PF":"689","PG":"675","PH":"63","PK":"92","PL":"48","PM":"508","PR":"1","PS":"970","PT":"351","PW":"680","PY":"595","QA":"974","RE":"262","RO":"40","RS":"381","RU":"7","RW":"250","SA":"966","SB":"677","SC":"248","SD":"249","SE":"46","SG":"65","SH":"290","SI":"386","SJ":"47","SK":"421","SL":"232","SM":"378","SN":"221","SO":"252","SR":"597","SS":"211","ST":"239","SV":"503","SX":"1","SY":"963","SZ":"268","TA":"290","TC":"1","TD":"235","TG":"228","TH":"66","TJ":"992","TK":"690","TL":"670","TM":"993","TN":"216","TO":"676","TR":"90","TT":"1","TV":"688","TW":"886","TZ":"255","UA":"380","UG":"256","US":"1","UY":"598","UZ":"998","VA":"39","VC":"1","VE":"58","VG":"1","VI":"1","VN":"84","VU":"678","WF":"681","WS":"685","XK":"383","YE":"967","YT":"262","ZA":"27","ZM":"260","ZW":"263"}'::jsonb ? country)
 or contact not like '+'||('{"AC":"247","AD":"376","AE":"971","AF":"93","AG":"1","AI":"1","AL":"355","AM":"374","AO":"244","AR":"54","AS":"1","AT":"43","AU":"61","AW":"297","AX":"358","AZ":"994","BA":"387","BB":"1","BD":"880","BE":"32","BF":"226","BG":"359","BH":"973","BI":"257","BJ":"229","BL":"590","BM":"1","BN":"673","BO":"591","BQ":"599","BR":"55","BS":"1","BT":"975","BW":"267","BY":"375","BZ":"501","CA":"1","CC":"61","CD":"243","CF":"236","CG":"242","CH":"41","CI":"225","CK":"682","CL":"56","CM":"237","CN":"86","CO":"57","CR":"506","CU":"53","CV":"238","CW":"599","CX":"61","CY":"357","CZ":"420","DE":"49","DJ":"253","DK":"45","DM":"1","DO":"1","DZ":"213","EC":"593","EE":"372","EG":"20","EH":"212","ER":"291","ES":"34","ET":"251","FI":"358","FJ":"679","FK":"500","FM":"691","FO":"298","FR":"33","GA":"241","GB":"44","GD":"1","GE":"995","GF":"594","GG":"44","GH":"233","GI":"350","GL":"299","GM":"220","GN":"224","GP":"590","GQ":"240","GR":"30","GT":"502","GU":"1","GW":"245","GY":"592","HK":"852","HN":"504","HR":"385","HT":"509","HU":"36","ID":"62","IE":"353","IL":"972","IM":"44","IN":"91","IO":"246","IQ":"964","IR":"98","IS":"354","IT":"39","JE":"44","JM":"1","JO":"962","JP":"81","KE":"254","KG":"996","KH":"855","KI":"686","KM":"269","KN":"1","KP":"850","KR":"82","KW":"965","KY":"1","KZ":"7","LA":"856","LB":"961","LC":"1","LI":"423","LK":"94","LR":"231","LS":"266","LT":"370","LU":"352","LV":"371","LY":"218","MA":"212","MC":"377","MD":"373","ME":"382","MF":"590","MG":"261","MH":"692","MK":"389","ML":"223","MM":"95","MN":"976","MO":"853","MP":"1","MQ":"596","MR":"222","MS":"1","MT":"356","MU":"230","MV":"960","MW":"265","MX":"52","MY":"60","MZ":"258","NA":"264","NC":"687","NE":"227","NF":"672","NG":"234","NI":"505","NL":"31","NO":"47","NP":"977","NR":"674","NU":"683","NZ":"64","OM":"968","PA":"507","PE":"51","PF":"689","PG":"675","PH":"63","PK":"92","PL":"48","PM":"508","PR":"1","PS":"970","PT":"351","PW":"680","PY":"595","QA":"974","RE":"262","RO":"40","RS":"381","RU":"7","RW":"250","SA":"966","SB":"677","SC":"248","SD":"249","SE":"46","SG":"65","SH":"290","SI":"386","SJ":"47","SK":"421","SL":"232","SM":"378","SN":"221","SO":"252","SR":"597","SS":"211","ST":"239","SV":"503","SX":"1","SY":"963","SZ":"268","TA":"290","TC":"1","TD":"235","TG":"228","TH":"66","TJ":"992","TK":"690","TL":"670","TM":"993","TN":"216","TO":"676","TR":"90","TT":"1","TV":"688","TW":"886","TZ":"255","UA":"380","UG":"256","US":"1","UY":"598","UZ":"998","VA":"39","VC":"1","VE":"58","VG":"1","VI":"1","VN":"84","VU":"678","WF":"681","WS":"685","XK":"383","YE":"967","YT":"262","ZA":"27","ZM":"260","ZW":"263"}'::jsonb ->> country)||'%') then return null;end if;
 if contact is null then country:=null;end if;
 info:=public.af_professional_onboarding_reserve(p_prefix,p_function,p_consent);
 if info is null or info->>'prefix' is distinct from lower(btrim(p_prefix)) then return null;end if;
 select lower(btrim(email)) into dest from auth.users where id=me and email_confirmed_at is not null;
 if dest is null then raise exception 'verified email unavailable';end if;
 insert into public.af_professional_contact_details(owner_id,personal_email,phone_e164,phone_country)
 values(me,dest,contact,country)
 on conflict(owner_id) do update set personal_email=excluded.personal_email,phone_e164=coalesce(excluded.phone_e164,af_professional_contact_details.phone_e164),phone_country=coalesce(excluded.phone_country,af_professional_contact_details.phone_country),
 sms_opt_in=case when excluded.phone_e164 is not null and af_professional_contact_details.phone_e164 is distinct from excluded.phone_e164 then false else af_professional_contact_details.sms_opt_in end,
 whatsapp_opt_in=case when excluded.phone_e164 is not null and af_professional_contact_details.phone_e164 is distinct from excluded.phone_e164 then false else af_professional_contact_details.whatsapp_opt_in end,updated_at=now();
 return info;
end $function$;
revoke all on function public.af_professional_onboarding_status() from public,anon;
revoke all on function public.af_professional_onboarding_reserve(text,text,boolean) from public,anon;
revoke all on function public.af_professional_onboarding_reserve_contact(text,text,boolean,text,text) from public,anon;
grant execute on function public.af_professional_onboarding_status() to authenticated;
grant execute on function public.af_professional_onboarding_reserve(text,text,boolean) to authenticated;
grant execute on function public.af_professional_onboarding_reserve_contact(text,text,boolean,text,text) to authenticated;
commit;

