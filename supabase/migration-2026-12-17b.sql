-- Mise à jour du 17/12/2026 (2) — exception de délai : dimanche 20/12 commandable jusqu'au samedi 19/12 à 18h30
create or replace function public.create_order(
  p_first_name text, p_last_name text, p_email text, p_quantity int, p_pickup_date date
) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  s public.settings;
  taken bigint;
  o public.orders;
begin
  perform pg_advisory_xact_lock(424242);
  select * into s from public.settings where id = 1;
  if not s.sales_open then raise exception 'SALES_CLOSED'; end if;
  if p_quantity < 1 or p_quantity > s.max_per_order then raise exception 'BAD_QUANTITY'; end if;
  if p_pickup_date < s.start_date or p_pickup_date > s.end_date
     or extract(isodow from p_pickup_date) = 1
     or (p_pickup_date >= date '2027-01-01' and extract(isodow from p_pickup_date) in (2, 3)) -- janvier : jeu → dim
     or p_pickup_date = any (s.closed_dates)
     or (p_pickup_date = date '2026-12-20' and (now() at time zone 'Europe/Paris') >= timestamp '2026-12-19 18:30') -- exception : dim 20/12 commandable jusqu'au sam 19/12 18h30
     or (p_pickup_date <> date '2026-12-20' and p_pickup_date < (now() at time zone 'Europe/Paris')::date + 2) then
    raise exception 'BAD_DATE';
  end if;
  select coalesce(sum(reserved), 0) into taken from public.reserved_by_day() r where r.pickup_date = p_pickup_date;
  if taken + p_quantity > s.daily_cap then raise exception 'SOLD_OUT'; end if;

  insert into public.orders (first_name, last_name, email, quantity, unit_price_cents, amount_cents, pickup_date)
  values (trim(p_first_name), trim(p_last_name), lower(trim(p_email)), p_quantity, s.price_cents, s.price_cents * p_quantity, p_pickup_date)
  returning * into o;
  return o;
end;
$$;
