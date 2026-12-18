-- One-time import of her blood sugar and food diary sheet (17-18 December 2026) into Bloom.
-- Run it in Supabase → SQL Editor AFTER migration 20261218000009_sugar_diary.sql. Safe to run more than once:
--   * care days are created if missing;
--   * a main meal she already logged in the app keeps its time, and only gets the food if it has none;
--   * a snack is matched by time (within 15 minutes) and otherwise added;
--   * a reading is added only if the same check at the same time isn't there yet;
--   * rows written by the first version of this script (same food text) are corrected to the sheet.
-- Times are Asia/Manila. The 1:25 AM snack on 18 December belongs to the 17 December care day (04:00-03:59).
-- The sheet's "1:37 AM" 145 reading on 18 December is read as 1:37 PM: the check about an hour after lunch.
-- The sheet's High/Low column isn't imported: Bloom works status out from the targets in Settings.
-- It writes only to the bloom schema and stops if there isn't exactly one Bloom household.

begin;

create temp table _diary (
  care_date date not null,
  meal bloom.meal_type,          -- set for a meal
  glucose bloom.glucose_kind,    -- set for a reading
  at timestamptz not null,
  food text,
  value smallint
) on commit drop;

insert into _diary (care_date, meal, glucose, at, food, value) values
  ('2026-12-17', 'breakfast', null, '2026-12-17 06:30+08', 'Longganisa, white boiled egg and rice, water', null),
  ('2026-12-17', 'lunch', null, '2026-12-17 13:56+08', 'Chicken, white rice, fries, BamYan (soup), water', null),
  ('2026-12-17', null, 'after_lunch', '2026-12-17 14:56+08', null, 205),
  ('2026-12-17', 'dinner', null, '2026-12-17 19:55+08', 'Fried bangus and white rice, water', null),
  ('2026-12-17', null, 'after_dinner', '2026-12-17 20:55+08', null, 128),
  ('2026-12-17', 'snack', null, '2026-12-18 01:25+08', 'Lemon Puff biscuit (2 pcs), water', null),
  ('2026-12-18', null, 'fasting', '2026-12-18 08:05+08', null, 77),
  ('2026-12-18', 'breakfast', null, '2026-12-18 08:15+08', 'Lemon Puff biscuit (2 pcs) and Anmum Materna', null),
  ('2026-12-18', null, 'after_breakfast', '2026-12-18 09:15+08', null, 146),
  ('2026-12-18', 'lunch', null, '2026-12-18 12:30+08', 'White rice, sinigang (baboy, sabaw, okra, kangkong), strawberries (3 pcs), water', null),
  ('2026-12-18', null, 'after_lunch', '2026-12-18 13:37+08', null, 145),
  ('2026-12-18', 'snack', null, '2026-12-18 14:28+08', 'Polvoron (1 pc)', null);

-- Food text the first version of this script wrote; those rows get the sheet's wording and times.
create temp table _old_food (food text primary key) on commit drop;
insert into _old_food values
  ('Longganisa, boiled egg, white rice, water'),
  ('Chicken, rice, fries, BamYan, water'),
  ('Fried bangus, white rice, water'),
  ('Lemon Puff biscuit (2 pcs), water'),
  ('Lemon Puff biscuit (2 pcs), Anmum Materna'),
  ('Rice, sinigang (pork, broth, okra, kangkong), strawberries (3 pcs), water');

do $$
declare
  hh uuid;
  patient uuid;
  n int;
  r record;
  cd uuid;
  m uuid;
  added_meals int := 0;
  filled int := 0;
  added_readings int := 0;
begin
  select count(*) into n from bloom.households;
  if n <> 1 then
    raise exception 'Expected exactly one Bloom household, found %. Nothing was imported.', n;
  end if;
  select id into hh from bloom.households;
  select id into patient from bloom.profiles where household_id = hh and role = 'patient';

  for r in select * from _diary order by at loop
    insert into bloom.care_days (household_id, date) values (hh, r.care_date) on conflict (household_id, date) do nothing;
    select id into cd from bloom.care_days where household_id = hh and date = r.care_date;

    if r.meal is not null and r.meal <> 'snack' then
      select id into m from bloom.meal_logs where care_day_id = cd and type = r.meal;
      if m is null then
        insert into bloom.meal_logs (household_id, care_day_id, type, eaten_at, food, logged_by) values (hh, cd, r.meal, r.at, r.food, patient);
        added_meals := added_meals + 1;
      else
        -- Her own app log keeps its time; a row from the first import takes the sheet's time and wording.
        update bloom.meal_logs
           set eaten_at = case when food in (select food from _old_food) then r.at else coalesce(eaten_at, r.at) end,
               food = r.food
         where id = m and (food is null or btrim(food) = '' or food in (select food from _old_food))
           and (food is distinct from r.food or (food in (select food from _old_food) and eaten_at is distinct from r.at));
        if found then filled := filled + 1; end if;
      end if;

    elsif r.meal = 'snack' then
      select id into m from bloom.meal_logs
       where care_day_id = cd and type = 'snack' and abs(extract(epoch from (eaten_at - r.at))) <= 900
       order by abs(extract(epoch from (eaten_at - r.at))) limit 1;
      if m is null then
        insert into bloom.meal_logs (household_id, care_day_id, type, eaten_at, food, logged_by) values (hh, cd, 'snack', r.at, r.food, patient);
        added_meals := added_meals + 1;
      else
        update bloom.meal_logs
           set food = r.food,
               eaten_at = case when food in (select food from _old_food) then r.at else eaten_at end
         where id = m and (food is null or btrim(food) = '' or food in (select food from _old_food))
           and (food is distinct from r.food or (food in (select food from _old_food) and eaten_at is distinct from r.at));
        if found then filled := filled + 1; end if;
      end if;

    else
      if not exists (select 1 from bloom.glucose_readings where care_day_id = cd and kind = r.glucose and measured_at = r.at) then
        m := null;
        if r.glucose in ('after_breakfast', 'after_lunch', 'after_dinner') then
          select id into m from bloom.meal_logs
           where care_day_id = cd and type = replace(r.glucose::text, 'after_', '')::bloom.meal_type and eaten_at is not null;
        end if;
        insert into bloom.glucose_readings (household_id, care_day_id, kind, meal_log_id, value_mgdl, measured_at, logged_by)
        values (hh, cd, r.glucose, m, r.value, r.at, patient);
        added_readings := added_readings + 1;
      end if;
    end if;
  end loop;

  raise notice 'Sugar diary import: % meals added, % meals given food or corrected, % readings added.', added_meals, filled, added_readings;
end $$;

commit;
