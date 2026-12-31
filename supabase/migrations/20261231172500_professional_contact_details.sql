begin;
-- Personal notification destinations are private, never added to member directory.
-- WhatsApp/SMS consent must be collected separately before enabling either channel.
create table public.af_professional_contact_details(
 owner_id uuid primary key references auth.users(id) on delete cascade,
 personal_email text not null,
 phone_e164 text,
 phone_country text,
 sms_opt_in boolean not null default false,
 whatsapp_opt_in boolean not null default false,
 updated_at timestamptz not null default now(),
 check((phone_e164 is null and phone_country is null) or (phone_e164 ~ '^\+[1-9][0-9]{7,14}$' and phone_country ~ '^[A-Z]{2}$' and phone_e164 is not null and phone_country is not null))
);
alter table public.af_professional_contact_details enable row level security;
revoke all on public.af_professional_contact_details from public,anon,authenticated;
grant select,insert,update on public.af_professional_contact_details to service_role;
create function public.af_professional_onboarding_reserve_contact(p_prefix text,p_function text,p_consent boolean,p_phone text,p_country text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); info jsonb; contact text; country text; dest text;
begin
 if me is null or length(coalesce(p_phone,''))>40 or length(coalesce(p_country,''))>8 then return null;end if;
 contact:=nullif(regexp_replace(coalesce(p_phone,''),'[[:space:]().-]','','g'),'');
 country:=nullif(upper(btrim(coalesce(p_country,''))),'');
 if contact is not null and (contact !~ '^\+[1-9][0-9]{7,14}$' or country is null or not country=any(array['AD', 'AE', 'AF', 'AG', 'AI', 'AL', 'AM', 'AO', 'AQ', 'AR', 'AS', 'AT', 'AU', 'AW', 'AX', 'AZ', 'BA', 'BB', 'BD', 'BE', 'BF', 'BG', 'BH', 'BI', 'BJ', 'BL', 'BM', 'BN', 'BO', 'BQ', 'BR', 'BS', 'BT', 'BV', 'BW', 'BY', 'BZ', 'CA', 'CC', 'CD', 'CF', 'CG', 'CH', 'CI', 'CK', 'CL', 'CM', 'CN', 'CO', 'CR', 'CU', 'CV', 'CW', 'CX', 'CY', 'CZ', 'DE', 'DJ', 'DK', 'DM', 'DO', 'DZ', 'EC', 'EE', 'EG', 'EH', 'ER', 'ES', 'ET', 'FI', 'FJ', 'FK', 'FM', 'FO', 'FR', 'GA', 'GB', 'GD', 'GE', 'GF', 'GG', 'GH', 'GI', 'GL', 'GM', 'GN', 'GP', 'GQ', 'GR', 'GS', 'GT', 'GU', 'GW', 'GY', 'HK', 'HM', 'HN', 'HR', 'HT', 'HU', 'ID', 'IE', 'IL', 'IM', 'IN', 'IO', 'IQ', 'IR', 'IS', 'IT', 'JE', 'JM', 'JO', 'JP', 'KE', 'KG', 'KH', 'KI', 'KM', 'KN', 'KP', 'KR', 'KW', 'KY', 'KZ', 'LA', 'LB', 'LC', 'LI', 'LK', 'LR', 'LS', 'LT', 'LU', 'LV', 'LY', 'MA', 'MC', 'MD', 'ME', 'MF', 'MG', 'MH', 'MK', 'ML', 'MM', 'MN', 'MO', 'MP', 'MQ', 'MR', 'MS', 'MT', 'MU', 'MV', 'MW', 'MX', 'MY', 'MZ', 'NA', 'NC', 'NE', 'NF', 'NG', 'NI', 'NL', 'NO', 'NP', 'NR', 'NU', 'NZ', 'OM', 'PA', 'PE', 'PF', 'PG', 'PH', 'PK', 'PL', 'PM', 'PN', 'PR', 'PS', 'PT', 'PW', 'PY', 'QA', 'RE', 'RO', 'RS', 'RU', 'RW', 'SA', 'SB', 'SC', 'SD', 'SE', 'SG', 'SH', 'SI', 'SJ', 'SK', 'SL', 'SM', 'SN', 'SO', 'SR', 'SS', 'ST', 'SV', 'SX', 'SY', 'SZ', 'TC', 'TD', 'TF', 'TG', 'TH', 'TJ', 'TK', 'TL', 'TM', 'TN', 'TO', 'TR', 'TT', 'TV', 'TW', 'TZ', 'UA', 'UG', 'UM', 'US', 'UY', 'UZ', 'VA', 'VC', 'VE', 'VG', 'VI', 'VN', 'VU', 'WF', 'WS', 'YE', 'YT', 'ZA', 'ZM', 'ZW'])) then return null;end if;
 if contact is null then country:=null;end if;
 -- For frequently selected countries, reject mismatched international prefixes.
 if contact is not null and not (case country
 when 'TG' then contact like '+228%' when 'BF' then contact like '+226%' when 'BJ' then contact like '+229%'
 when 'SN' then contact like '+221%' when 'CI' then contact like '+225%' when 'FR' then contact like '+33%'
 when 'CD' then contact like '+243%' when 'CG' then contact like '+242%' when 'ML' then contact like '+223%'
 when 'GH' then contact like '+233%' when 'NG' then contact like '+234%' when 'TN' then contact like '+216%'
 when 'MA' then contact like '+212%' when 'CM' then contact like '+237%' when 'NE' then contact like '+227%'
 else true end) then return null;end if;
 info:=public.af_professional_onboarding_reserve(p_prefix,p_function,p_consent);
 if info is null or info->>'prefix' is distinct from lower(btrim(p_prefix)) then return null;end if;
 select lower(btrim(email)) into dest from auth.users where id=me and email_confirmed_at is not null;
 if dest is null then raise exception 'verified email unavailable';end if;
 insert into public.af_professional_contact_details(owner_id,personal_email,phone_e164,phone_country)
 values(me,dest,contact,country)
 on conflict(owner_id) do update set personal_email=excluded.personal_email,phone_e164=excluded.phone_e164,phone_country=excluded.phone_country,
 sms_opt_in=case when af_professional_contact_details.phone_e164 is distinct from excluded.phone_e164 then false else af_professional_contact_details.sms_opt_in end,
 whatsapp_opt_in=case when af_professional_contact_details.phone_e164 is distinct from excluded.phone_e164 then false else af_professional_contact_details.whatsapp_opt_in end,updated_at=now();
 return info;
end $$;
revoke all on function public.af_professional_onboarding_reserve_contact(text,text,boolean,text,text) from public,anon,authenticated;
grant execute on function public.af_professional_onboarding_reserve_contact(text,text,boolean,text,text) to authenticated;
commit;
