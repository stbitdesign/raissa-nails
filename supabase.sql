-- Execute no SQL Editor do Supabase.
create table if not exists public.appointments (
 id uuid primary key default gen_random_uuid(),
 customer_name text not null,
 phone text not null,
 service text not null,
 price numeric(10,2) not null,
 appointment_date date not null,
 start_time time not null,
 status text not null default 'confirmed' check (status in ('confirmed','cancelled')),
 created_at timestamptz not null default now()
);
-- Impede duas reservas ativas no mesmo horário; horários cancelados podem ser reservados novamente.
create unique index if not exists unique_active_slot
on public.appointments(appointment_date,start_time) where status='confirmed';

create table if not exists public.admin_users (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.appointments enable row level security;
alter table public.admin_users enable row level security;

-- O público consulta somente os horários ocupados, nunca nomes ou telefones.
create or replace function public.get_busy_slots(p_date date)
returns table(start_time time)
language sql stable security definer
set search_path = public
as $$
 select a.start_time from public.appointments a
 where a.appointment_date=p_date and a.status='confirmed';
$$;
grant execute on function public.get_busy_slots(date) to anon, authenticated;

create policy "public can book" on public.appointments for insert to anon, authenticated with check (
 status='confirmed' and appointment_date >= current_date
 and extract(dow from appointment_date) <> 0
 and start_time >= time '08:00' and start_time <= time '21:20'
);
create policy "admin full access" on public.appointments for all to authenticated
 using (exists(select 1 from public.admin_users a where a.user_id=auth.uid()))
 with check (exists(select 1 from public.admin_users a where a.user_id=auth.uid()));
create policy "admin can read own authorization" on public.admin_users for select to authenticated using (user_id=auth.uid());

-- Depois de criar a conta da Raissa em Authentication > Users, insira o UUID:
-- insert into public.admin_users(user_id) values ('UUID-DA-RAISSA');
-- Crie um bucket "gallery" e configure políticas de Storage para upload apenas de admins.
