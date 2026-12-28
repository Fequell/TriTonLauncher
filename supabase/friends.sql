-- TriTon Launcher friends system
-- Run this file once in Supabase Dashboard -> SQL Editor.

create table if not exists public.triton_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  friend_id text not null unique check (friend_id ~ '^[0-9]{8}$'),
  display_name text not null default 'Игрок',
  created_at timestamptz not null default now()
);

create table if not exists public.triton_friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (sender_id <> receiver_id)
);

create index if not exists triton_friend_requests_receiver_idx
  on public.triton_friend_requests(receiver_id, status, created_at desc);
create index if not exists triton_friend_requests_sender_idx
  on public.triton_friend_requests(sender_id, status, created_at desc);

create or replace function public.triton_create_profile()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  new_friend_id text;
  label text;
begin
  label := coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''),
                    nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Игрок');
  loop
    new_friend_id := lpad(floor(random() * 100000000)::bigint::text, 8, '0');
    exit when not exists (select 1 from public.triton_profiles p where p.friend_id = new_friend_id);
  end loop;
  insert into public.triton_profiles(user_id, friend_id, display_name)
  values (new.id, new_friend_id, left(label, 32))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists triton_auth_user_created on auth.users;
create trigger triton_auth_user_created
after insert on auth.users
for each row execute procedure public.triton_create_profile();

insert into public.triton_profiles(user_id, friend_id, display_name)
select u.id,
       lpad(floor(random() * 100000000)::bigint::text, 8, '0'),
       left(coalesce(nullif(split_part(coalesce(u.email, ''), '@', 1), ''), 'Игрок'), 32)
from auth.users u
where not exists (select 1 from public.triton_profiles p where p.user_id = u.id)
on conflict (user_id) do nothing;

alter table public.triton_profiles enable row level security;
alter table public.triton_friend_requests enable row level security;

drop policy if exists "Users can read own TriTon profile" on public.triton_profiles;
create policy "Users can read own TriTon profile"
on public.triton_profiles for select to authenticated
using (user_id = auth.uid());

drop policy if exists "Users can read their own friend requests" on public.triton_friend_requests;
create policy "Users can read their own friend requests"
on public.triton_friend_requests for select to authenticated
using (sender_id = auth.uid() or receiver_id = auth.uid());

create or replace function public.triton_my_profile()
returns table(friend_id text, display_name text)
language sql stable security definer set search_path = public, auth
as $$
  select p.friend_id, p.display_name
  from public.triton_profiles p
  where p.user_id = auth.uid();
$$;

create or replace function public.triton_find_user(p_friend_id text)
returns table(friend_id text, display_name text)
language sql stable security definer set search_path = public, auth
as $$
  select p.friend_id, p.display_name
  from public.triton_profiles p
  where p.friend_id = p_friend_id and p.user_id <> auth.uid()
  limit 1;
$$;

create or replace function public.triton_send_friend_request(p_friend_id text)
returns text
language plpgsql security definer set search_path = public, auth
as $$
declare
  target_user uuid;
  existing_status text;
begin
  select p.user_id into target_user
  from public.triton_profiles p where p.friend_id = p_friend_id;
  if target_user is null then raise exception 'Игрок с таким ID не найден.'; end if;
  if target_user = auth.uid() then raise exception 'Нельзя добавить самого себя.'; end if;

  select r.status into existing_status
  from public.triton_friend_requests r
  where ((r.sender_id = auth.uid() and r.receiver_id = target_user)
      or (r.sender_id = target_user and r.receiver_id = auth.uid()))
  order by case when r.status = 'accepted' then 0 else 1 end, r.created_at desc
  limit 1;

  if existing_status = 'accepted' then raise exception 'Вы уже друзья.'; end if;
  if existing_status = 'pending' then raise exception 'Заявка уже существует. Проверь входящие заявки.'; end if;

  insert into public.triton_friend_requests(sender_id, receiver_id)
  values (auth.uid(), target_user);
  return 'Заявка отправлена.';
end;
$$;

create or replace function public.triton_friend_requests()
returns table(request_id uuid, friend_id text, display_name text, direction text, created_at timestamptz)
language sql stable security definer set search_path = public, auth
as $$
  select r.id,
         p.friend_id,
         p.display_name,
         case when r.receiver_id = auth.uid() then 'incoming' else 'outgoing' end,
         r.created_at
  from public.triton_friend_requests r
  join public.triton_profiles p
    on p.user_id = case when r.sender_id = auth.uid() then r.receiver_id else r.sender_id end
  where (r.sender_id = auth.uid() or r.receiver_id = auth.uid())
    and r.status = 'pending'
  order by r.created_at desc;
$$;

create or replace function public.triton_friends()
returns table(friend_id text, display_name text, since timestamptz)
language sql stable security definer set search_path = public, auth
as $$
  select p.friend_id, p.display_name, r.responded_at
  from public.triton_friend_requests r
  join public.triton_profiles p
    on p.user_id = case when r.sender_id = auth.uid() then r.receiver_id else r.sender_id end
  where (r.sender_id = auth.uid() or r.receiver_id = auth.uid())
    and r.status = 'accepted'
  order by p.display_name;
$$;

create or replace function public.triton_respond_friend_request(p_request_id uuid, p_accept boolean)
returns text
language plpgsql security definer set search_path = public, auth
as $$
begin
  update public.triton_friend_requests
  set status = case when p_accept then 'accepted' else 'declined' end,
      responded_at = now()
  where id = p_request_id and receiver_id = auth.uid() and status = 'pending';
  if not found then raise exception 'Заявка не найдена или уже обработана.'; end if;
  return case when p_accept then 'Заявка принята.' else 'Заявка отклонена.' end;
end;
$$;

create or replace function public.triton_remove_friend(p_friend_id text)
returns text
language plpgsql security definer set search_path = public, auth
as $$
declare target_user uuid;
begin
  select p.user_id into target_user from public.triton_profiles p where p.friend_id = p_friend_id;
  if target_user is null then raise exception 'Друг не найден.'; end if;
  delete from public.triton_friend_requests r
  where r.status = 'accepted'
    and ((r.sender_id = auth.uid() and r.receiver_id = target_user)
      or (r.sender_id = target_user and r.receiver_id = auth.uid()));
  return 'Друг удалён.';
end;
$$;

revoke all on function public.triton_my_profile() from public, anon;
revoke all on function public.triton_find_user(text) from public, anon;
revoke all on function public.triton_send_friend_request(text) from public, anon;
revoke all on function public.triton_friend_requests() from public, anon;
revoke all on function public.triton_friends() from public, anon;
revoke all on function public.triton_respond_friend_request(uuid, boolean) from public, anon;
revoke all on function public.triton_remove_friend(text) from public, anon;

grant execute on function public.triton_my_profile() to authenticated;
grant execute on function public.triton_find_user(text) to authenticated;
grant execute on function public.triton_send_friend_request(text) to authenticated;
grant execute on function public.triton_friend_requests() to authenticated;
grant execute on function public.triton_friends() to authenticated;
grant execute on function public.triton_respond_friend_request(uuid, boolean) to authenticated;
grant execute on function public.triton_remove_friend(text) to authenticated;
