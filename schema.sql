-- Run this in InsForge SQL Editor before starting the app

create table if not exists families (
  id uuid default gen_random_uuid() primary key,
  parent_name text,
  child_name text,
  city text,
  caretaker_name text,
  call_schedule text,
  daily_routine text,
  memories text,
  confusion_triggers text,
  illness text,
  medicine_times text,
  meal_times text,
  safe_zone_lat float,
  safe_zone_lng float,
  safe_zone_radius_meters int default 200,
  current_lat float,
  current_lng float,
  current_location_updated_at timestamp,
  created_at timestamp default now()
);

create table if not exists conversations (
  id uuid default gen_random_uuid() primary key,
  family_id uuid references families(id) on delete cascade,
  role text check (role in ('user', 'assistant', 'system')),
  message text,
  confusion_score int default 0,
  distress_score int default 0,
  created_at timestamp default now()
);

create table if not exists alerts (
  id uuid default gen_random_uuid() primary key,
  family_id uuid references families(id) on delete cascade,
  type text check (type in ('location', 'distress', 'no_movement', 'missed_medicine', 'missed_meal')),
  message text,
  tavily_tip text,
  seen boolean default false,
  created_at timestamp default now()
);

create table if not exists medication_log (
  id uuid default gen_random_uuid() primary key,
  family_id uuid references families(id) on delete cascade,
  medicine_name text,
  scheduled_time text,
  taken boolean default false,
  logged_at timestamp default now()
);

create table if not exists meal_log (
  id uuid default gen_random_uuid() primary key,
  family_id uuid references families(id) on delete cascade,
  meal_type text check (meal_type in ('breakfast', 'lunch', 'dinner')),
  eaten boolean default false,
  logged_at timestamp default now()
);
