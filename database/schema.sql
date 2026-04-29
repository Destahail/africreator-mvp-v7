
create extension if not exists "uuid-ossp";

create table if not exists creators (
  id uuid primary key default uuid_generate_v4(),
  profile_url text unique not null,
  username text,
  name text,
  profile_image text,
  country text default 'Ethiopia',
  city text,
  category text default 'Entertainment and Music',
  niche text default 'General',
  language text default 'Amharic',
  followers bigint default 0,
  total_likes bigint default 0,
  video_count bigint default 0,
  avg_views bigint default 0,
  avg_likes bigint default 0,
  engagement numeric default 0,
  growth numeric default 0,
  confidence numeric default 0,
  audience_quality_score numeric default 0,
  campaign_fit_score numeric default 0,
  data_source text default 'fallback_public_record',
  sync_mode text default 'auto_10_min',
  sync_status text default 'queued',
  scrape_status text default 'pending',
  contact_status text default 'locked',
  contact_email text,
  contact_phone text,
  notes text,
  message text,
  last_synced_at timestamptz,
  next_sync_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists creator_metric_history (
  id uuid primary key default uuid_generate_v4(),
  creator_id uuid references creators(id) on delete cascade,
  followers bigint default 0,
  total_likes bigint default 0,
  video_count bigint default 0,
  avg_views bigint default 0,
  avg_likes bigint default 0,
  engagement numeric default 0,
  captured_at timestamptz default now()
);

create table if not exists sync_logs (
  id uuid primary key default uuid_generate_v4(),
  creator_id uuid references creators(id) on delete set null,
  username text,
  type text,
  status text,
  message text,
  created_at timestamptz default now()
);

create table if not exists campaigns (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  brand_name text,
  country text default 'Ethiopia',
  category text,
  objective text,
  budget_level text default 'Medium',
  status text default 'Planning',
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists campaign_creators (
  id uuid primary key default uuid_generate_v4(),
  campaign_id uuid references campaigns(id) on delete cascade,
  creator_id uuid references creators(id) on delete cascade,
  status text default 'Shortlisted',
  note text,
  created_at timestamptz default now()
);

create table if not exists trends (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  type text default 'Hashtag',
  country text default 'Ethiopia',
  category text,
  score numeric default 0,
  growth numeric default 0,
  status text default 'Published',
  created_at timestamptz default now()
);

create index if not exists idx_creators_username on creators(username);
create index if not exists idx_creators_country on creators(country);
create index if not exists idx_creators_category on creators(category);
create index if not exists idx_creators_sync_mode on creators(sync_mode);
create index if not exists idx_campaigns_status on campaigns(status);
create index if not exists idx_trends_country on trends(country);
