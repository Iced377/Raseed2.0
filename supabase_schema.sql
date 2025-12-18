-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- PROFILES
-- Extends the default auth.users table
create table public.profiles (
  id uuid references auth.users not null primary key,
  first_name text,
  last_name text,
  date_of_birth date,
  target_retirement_age integer default 65,
  currency text default 'USD',
  life_expectancy integer default 90,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable Row Level Security (RLS)
alter table public.profiles enable row level security;

-- Policies for Profiles
create policy "Public profiles are viewable by everyone." on public.profiles
  for select using (true);

create policy "Users can insert their own profile." on public.profiles
  for insert with check (auth.uid() = id);

create policy "Users can update own profile." on public.profiles
  for update using (auth.uid() = id);

-- INCOME STREAMS
create table public.income_streams (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) not null,
  name text not null, -- e.g., "Main Salary", "Rental A"
  amount numeric not null,
  frequency text not null, -- 'monthly', 'annually', 'weekly'
  type text default 'salary', -- 'salary', 'bonus', 'dividend', 'rental', 'other'
  growth_rate numeric default 2.0, -- Annual percentage growth
  starts_at date default CURRENT_DATE,
  ends_at date, -- Optional (e.g., retirement date)
  q1_start_month integer, -- 1-12, used if frequency is quarterly
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.income_streams enable row level security;
create policy "Users can view own income." on public.income_streams for select using (auth.uid() = user_id);
create policy "Users can insert own income." on public.income_streams for insert with check (auth.uid() = user_id);
create policy "Users can update own income." on public.income_streams for update using (auth.uid() = user_id);

-- ASSETS
create table public.assets (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) not null,
  name text not null,
  type text not null, -- 'cash', 'equity', 'real_estate', 'crypto', 'bond'
  monitor_value numeric not null,
  expected_return numeric, -- Annual %
  is_liquid boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.assets enable row level security;
create policy "Users can view own assets." on public.assets for select using (auth.uid() = user_id);
create policy "Users can insert own assets." on public.assets for insert with check (auth.uid() = user_id);
create policy "Users can update own assets." on public.assets for update using (auth.uid() = user_id);

-- LIABILITIES
create table public.liabilities (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) not null,
  name text not null, -- "Home Mortgage"
  type text default 'loan', -- 'mortgage', 'loan', 'credit_card'
  balance numeric not null,
  interest_rate numeric,
  monthly_payment numeric,
  payoff_date date, -- Optional manual override
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.liabilities enable row level security;
create policy "Users can view own liabilities." on public.liabilities for select using (auth.uid() = user_id);
create policy "Users can insert own liabilities." on public.liabilities for insert with check (auth.uid() = user_id);
create policy "Users can update own liabilities." on public.liabilities for update using (auth.uid() = user_id);

-- Trigger to handle new user signup automatically
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, first_name, last_name)
  values (new.id, new.raw_user_meta_data->>'full_name', '');
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
