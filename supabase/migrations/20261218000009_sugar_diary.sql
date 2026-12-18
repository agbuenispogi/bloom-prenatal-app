-- Blood sugar and food diary (her OB asked her to monitor blood sugar).
-- Adds what she ate to each meal log, a readings table, a 'sugar_check' reminder kind and the sugar targets.
-- Bloom records and reminds; the targets come from her OB and Bloom gives no medical advice.

-- What she ate, per meal (optional). Nothing else on meal_logs changes.
alter table bloom.meal_logs
  add column food text check (food is null or char_length(food) <= 500);

create type bloom.glucose_kind as enum ('fasting', 'after_breakfast', 'after_lunch', 'after_dinner', 'other');

-- One push "time for a sugar check" an hour after a main meal. Not used elsewhere in this migration,
-- so adding the value inside the same script is safe.
alter type bloom.reminder_kind add value if not exists 'sugar_check';

create table bloom.glucose_readings (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  care_day_id uuid not null,
  kind bloom.glucose_kind not null,
  meal_log_id uuid references bloom.meal_logs (id) on delete set null,
  value_mgdl smallint not null check (value_mgdl between 20 and 600),
  measured_at timestamptz not null,
  notes text check (notes is null or char_length(notes) <= 300),
  logged_by uuid references bloom.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (care_day_id, household_id) references bloom.care_days (id, household_id) on delete cascade
);
-- Several readings per kind are allowed (no unique index on kind).
create index glucose_readings_care_day_idx on bloom.glucose_readings (care_day_id);
create index glucose_readings_household_time_idx on bloom.glucose_readings (household_id, measured_at);

-- Row-level security: household members read; members who can log write, edit and delete.
-- A reading may only point at a meal of the same household (checked here, so meal_logs needs no new key).
alter table bloom.glucose_readings enable row level security;
revoke all on bloom.glucose_readings from anon;
grant select, insert, update, delete on bloom.glucose_readings to authenticated;

create function bloom.meal_in_household(p_meal uuid, p_household uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_meal is null or exists (select 1 from bloom.meal_logs m where m.id = p_meal and m.household_id = p_household)
$$;
revoke all on function bloom.meal_in_household(uuid, uuid) from public, anon;
grant execute on function bloom.meal_in_household(uuid, uuid) to authenticated;

create policy glucose_readings_select on bloom.glucose_readings for select to authenticated
  using (household_id = bloom.auth_household_id());
create policy glucose_readings_insert on bloom.glucose_readings for insert to authenticated
  with check (household_id = bloom.auth_household_id() and bloom.auth_can_log()
              and bloom.meal_in_household(meal_log_id, household_id));
create policy glucose_readings_update on bloom.glucose_readings for update to authenticated
  using (household_id = bloom.auth_household_id() and bloom.auth_can_log())
  with check (household_id = bloom.auth_household_id() and bloom.meal_in_household(meal_log_id, household_id));
create policy glucose_readings_delete on bloom.glucose_readings for delete to authenticated
  using (household_id = bloom.auth_household_id() and bloom.auth_can_log());

-- Sugar targets (from her OB), following the settings-keys pattern of migration 0004.
alter table bloom.households alter column settings set default (
  '{
    "anmum_deadline": "21:00",
    "summary_time": "09:00",
    "iron_spacing_min": 120,
    "nag_after_min": 15,
    "escalate_after_min": 30,
    "caregiver_can_log": false,
    "care_day_starts": "04:00",
    "meal_windows": {
      "breakfast": ["07:00", "10:00"],
      "lunch": ["10:00", "12:00"],
      "dinner": ["17:00", "22:00"]
    },
    "bedtime_default": "01:00",
    "late_grace_min": 15,
    "meal_lead_min": 30,
    "shift_prep_min": 30,
    "sugar_enabled": true,
    "fasting_max": 95,
    "post_meal_max": 140,
    "above_band": 20,
    "low_alert": 60,
    "check_after_minutes": 60
  }'::jsonb
);

update bloom.households
   set settings = '{"sugar_enabled": true, "fasting_max": 95, "post_meal_max": 140, "above_band": 20, "low_alert": 60, "check_after_minutes": 60}'::jsonb || settings;
