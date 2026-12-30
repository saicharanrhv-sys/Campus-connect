-- Apply once in the Supabase SQL Editor before deploying the updated API.
-- This project intentionally has no sign-in. The RPCs are public and must be treated as public write controls.

create index if not exists registrations_event_id_idx on public.registrations (event_id);
create index if not exists registrations_user_id_idx on public.registrations (user_id);

grant usage on schema public to anon, authenticated;
grant select on public.users, public.events, public.registrations to anon, authenticated;
revoke insert, update, delete on public.events, public.registrations from anon, authenticated;

alter table public.users enable row level security;
alter table public.events enable row level security;
alter table public.registrations enable row level security;

do $$ begin
    if not exists (select 1 from pg_policies where schemaname='public' and tablename='users' and policyname='cc_public_users_read') then
        create policy cc_public_users_read on public.users for select to anon, authenticated using (true);
    end if;
    if not exists (select 1 from pg_policies where schemaname='public' and tablename='events' and policyname='cc_public_events_read') then
        create policy cc_public_events_read on public.events for select to anon, authenticated using (true);
    end if;
    if not exists (select 1 from pg_policies where schemaname='public' and tablename='registrations' and policyname='cc_public_registrations_read') then
        create policy cc_public_registrations_read on public.registrations for select to anon, authenticated using (true);
    end if;
end $$;

create or replace function public.cc_create_event(p_organizer_id uuid, p_title text, p_capacity integer, p_status text default 'open')
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare created_event public.events%rowtype;
begin
    if p_title is null or length(btrim(p_title)) = 0 then
        raise exception using errcode='P0001', message='invalid_title';
    end if;
    if p_capacity is null or p_capacity < 1 then
        raise exception using errcode='P0001', message='invalid_capacity';
    end if;
    if not exists (select 1 from public.users where id=p_organizer_id and lower(role)='organizer') then
        raise exception using errcode='P0002', message='organizer_not_found';
    end if;
    insert into public.events (organizer_id, title, capacity, status)
    values (p_organizer_id, btrim(p_title), p_capacity, coalesce(nullif(lower(btrim(p_status)), ''), 'open'))
    returning * into created_event;
    return to_jsonb(created_event);
end;
$$;

create or replace function public.cc_register_for_event(p_event_id uuid, p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare selected_event public.events%rowtype; inserted_registration public.registrations%rowtype; registration_total integer;
begin
    perform pg_advisory_xact_lock(hashtextextended(p_event_id::text, 0));
    select * into selected_event from public.events where id=p_event_id;
    if not found then raise exception using errcode='P0002', message='event_not_found'; end if;
    if lower(coalesce(selected_event.status, '')) in ('closed','completed','cancelled','canceled') then
        raise exception using errcode='P0001', message='event_closed';
    end if;
    select count(*)::integer into registration_total from public.registrations where event_id=p_event_id;
    if exists (select 1 from public.registrations where event_id=p_event_id and user_id=p_user_id) then
        raise exception using errcode='P0001', message='already_registered';
    end if;
    if selected_event.capacity is null or registration_total >= selected_event.capacity then
        raise exception using errcode='P0001', message='event_full';
    end if;
    if not exists (select 1 from public.users where id=p_user_id and lower(role)='student') then
        raise exception using errcode='P0002', message='student_not_found';
    end if;
    insert into public.registrations (user_id,event_id) values (p_user_id,p_event_id) returning * into inserted_registration;
    return jsonb_build_object('registration',to_jsonb(inserted_registration),'registered_count',registration_total+1,'available_seats',selected_event.capacity-registration_total-1);
end;
$$;

create or replace function public.cc_deregister_from_event(p_event_id uuid, p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare selected_event public.events%rowtype; removed_registration public.registrations%rowtype; registration_total integer;
begin
    perform pg_advisory_xact_lock(hashtextextended(p_event_id::text, 0));
    select * into selected_event from public.events where id=p_event_id;
    if not found then raise exception using errcode='P0002', message='event_not_found'; end if;
    delete from public.registrations where event_id=p_event_id and user_id=p_user_id returning * into removed_registration;
    if not found then raise exception using errcode='P0001', message='registration_not_found'; end if;
    select count(*)::integer into registration_total from public.registrations where event_id=p_event_id;
    return jsonb_build_object('registration',to_jsonb(removed_registration),'registered_count',registration_total,'available_seats',greatest(0,selected_event.capacity-registration_total));
end;
$$;

create or replace function public.cc_update_event(p_event_id uuid, p_title text default null, p_capacity integer default null, p_status text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare selected_event public.events%rowtype; updated_event public.events%rowtype; registration_total integer;
begin
    perform pg_advisory_xact_lock(hashtextextended(p_event_id::text, 0));
    select * into selected_event from public.events where id=p_event_id;
    if not found then raise exception using errcode='P0002', message='event_not_found'; end if;
    select count(*)::integer into registration_total from public.registrations where event_id=p_event_id;
    if p_capacity is not null and p_capacity < registration_total then
        raise exception using errcode='P0001', message='capacity_below_registration_count';
    end if;
    if p_capacity is not null and p_capacity < 1 then raise exception using errcode='P0001', message='invalid_capacity'; end if;
    if p_title is not null and length(btrim(p_title)) = 0 then raise exception using errcode='P0001', message='invalid_title'; end if;
    update public.events set title=coalesce(nullif(btrim(p_title),''),title), capacity=coalesce(p_capacity,capacity), status=coalesce(nullif(lower(btrim(p_status)),''),status)
     where id=p_event_id returning * into updated_event;
    return to_jsonb(updated_event);
end;
$$;

create or replace function public.cc_delete_event(p_event_id uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare selected_event_id uuid;
begin
    perform pg_advisory_xact_lock(hashtextextended(p_event_id::text, 0));
    select id into selected_event_id from public.events where id=p_event_id;
    if not found then raise exception using errcode='P0002', message='event_not_found'; end if;
    delete from public.registrations where event_id=p_event_id;
    delete from public.events where id=p_event_id;
    return true;
end;
$$;

revoke all on function public.cc_create_event(uuid,text,integer,text) from public;
revoke all on function public.cc_register_for_event(uuid,uuid) from public;
revoke all on function public.cc_deregister_from_event(uuid,uuid) from public;
revoke all on function public.cc_update_event(uuid,text,integer,text) from public;
revoke all on function public.cc_delete_event(uuid) from public;
grant execute on function public.cc_create_event(uuid,text,integer,text) to anon, authenticated;
grant execute on function public.cc_register_for_event(uuid,uuid) to anon, authenticated;
grant execute on function public.cc_deregister_from_event(uuid,uuid) to anon, authenticated;
grant execute on function public.cc_update_event(uuid,text,integer,text) to anon, authenticated;
grant execute on function public.cc_delete_event(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
