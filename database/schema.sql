-- Run once in Supabase SQL Editor. All tables are private to the server.
create table if not exists public.wte_profiles(id uuid primary key default gen_random_uuid(), created_at timestamptz default now());
create table if not exists public.wte_devices(id uuid primary key default gen_random_uuid(), profile uuid not null references public.wte_profiles on delete cascade, h text unique not null, created_at timestamptz default now());
create table if not exists public.wte_favorites(profile uuid references public.wte_profiles on delete cascade, meal integer not null, primary key(profile,meal));
create table if not exists public.wte_pairs(profile uuid references public.wte_profiles on delete cascade, code text primary key, qr text unique not null, expires timestamptz not null);
create table if not exists public.wte_ops(profile uuid references public.wte_profiles on delete cascade, op uuid not null, created_at timestamptz default now(), primary key(profile,op));
alter table public.wte_profiles enable row level security;
alter table public.wte_devices enable row level security;
alter table public.wte_favorites enable row level security;
alter table public.wte_pairs enable row level security;
alter table public.wte_ops enable row level security;
revoke all on public.wte_profiles,public.wte_devices,public.wte_favorites,public.wte_pairs,public.wte_ops from anon,authenticated;
create or replace function public.wte_sync(action text,args jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare p uuid; d uuid; target uuid; ids jsonb; devices jsonb; changed integer;
begin
 select profile,id into p,d from public.wte_devices where h=args->>'h';
 if action='create' or action='join' then
  if p is not null then return jsonb_build_object('error','이미 연결된 기기입니다.'); end if;
  if action='create' then insert into public.wte_profiles default values returning id into p;
  else
   select profile into p from public.wte_pairs where (code=args->>'code' or qr=args->>'code') and expires>now();
   if p is null then return jsonb_build_object('error','연결코드가 잘못되었거나 만료되었어요.'); end if;
  end if;
  perform 1 from public.wte_profiles where id=p for update;
  if action='join' then
   delete from public.wte_pairs where profile=p and (code=args->>'code' or qr=args->>'code') and expires>now();
   if not found then return jsonb_build_object('error','연결코드가 만료되었어요.'); end if;
  end if;
  if (select count(*) from public.wte_devices where profile=p)>=10 then return jsonb_build_object('error','최대 10대까지 연결할 수 있어요.'); end if;
  insert into public.wte_devices(profile,h) values(p,args->>'new_h') returning id into d;
  insert into public.wte_favorites(profile,meal) select p,value::integer from jsonb_array_elements_text(args->'ids') on conflict do nothing;
 else
  if p is null then return jsonb_build_object('error','unauthorized'); end if;
  perform 1 from public.wte_profiles where id=p for update;
  if not exists(select 1 from public.wte_devices where id=d and profile=p) then return jsonb_build_object('error','unauthorized'); end if;
  if action='pair' then
   delete from public.wte_pairs where expires<=now() or profile=p;
   insert into public.wte_pairs values(p,args->>'code',args->>'qr',now()+interval '5 minutes');
   return jsonb_build_object('ok',true);
  elsif action='change' then
   insert into public.wte_ops(profile,op) values(p,(args->>'op')::uuid) on conflict do nothing;
   get diagnostics changed=row_count;
   if changed=1 then
    if (args->>'liked')::boolean then insert into public.wte_favorites values(p,(args->>'id')::integer) on conflict do nothing;
    else delete from public.wte_favorites where profile=p and meal=(args->>'id')::integer; end if;
   end if;
  elsif action='revoke' then
   target=(args->>'device')::uuid;
   delete from public.wte_devices where profile=p and id=target;
   delete from public.wte_pairs where profile=p;
   if not exists(select 1 from public.wte_devices where profile=p) then delete from public.wte_profiles where id=p; end if;
   if target=d then return jsonb_build_object('disconnected',true); end if;
  elsif action='delete' then delete from public.wte_profiles where id=p; return jsonb_build_object('disconnected',true);
  elsif action<>'state' then return jsonb_build_object('error','invalid action'); end if;
 end if;
 select coalesce(jsonb_agg(meal order by meal),'[]'::jsonb) into ids from public.wte_favorites where profile=p;
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'current',id=d,'created',created_at) order by created_at),'[]'::jsonb) into devices from public.wte_devices where profile=p;
 return jsonb_build_object('ids',ids,'devices',devices,'profile',p);
end $$;
revoke all on function public.wte_sync(text,jsonb) from public,anon,authenticated;
grant execute on function public.wte_sync(text,jsonb) to service_role;
