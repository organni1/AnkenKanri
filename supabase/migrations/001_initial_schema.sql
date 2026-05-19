create extension if not exists "pgcrypto";

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  industry text,
  default_currency text not null default 'JPY',
  gross_margin_threshold numeric not null default 0.2,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text,
  created_at timestamptz not null default now()
);

create table public.company_users (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  unique(company_id, user_id)
);

create table public.uploads (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  original_file_name text not null,
  file_path text,
  file_type text not null check (file_type in ('xlsx', 'csv')),
  row_count integer not null default 0,
  period text not null,
  currency text not null default 'JPY',
  gross_margin_threshold numeric not null default 0.2,
  delete_original_after_processing boolean not null default true,
  status text not null check (status in ('uploaded', 'parsed', 'failed')),
  created_at timestamptz not null default now()
);

create table public.uploaded_rows (
  id uuid primary key default gen_random_uuid(),
  upload_id uuid not null references public.uploads(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  row_number integer not null,
  project_name text,
  normalized_project_name text,
  client_name text,
  transaction_type text,
  transaction_date date,
  amount numeric,
  status text,
  vendor_or_partner text,
  person_in_charge text,
  invoice_no text,
  due_date date,
  memo text,
  transaction_id text,
  raw_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.diagnosis_runs (
  id uuid primary key default gen_random_uuid(),
  upload_id uuid not null references public.uploads(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null check (status in ('running', 'completed', 'failed')),
  total_revenue numeric not null default 0,
  total_outsourcing_cost numeric not null default 0,
  total_expense numeric not null default 0,
  total_cost numeric not null default 0,
  total_gross_profit numeric not null default 0,
  total_gross_profit_rate numeric,
  project_count integer not null default 0,
  transaction_count integer not null default 0,
  alert_count integer not null default 0,
  validation_issue_count integer not null default 0,
  is_paid boolean not null default false,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.project_summaries (
  id uuid primary key default gen_random_uuid(),
  diagnosis_run_id uuid not null references public.diagnosis_runs(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  project_name text not null,
  client_name text,
  revenue_total numeric not null default 0,
  outsourcing_cost_total numeric not null default 0,
  expense_total numeric not null default 0,
  cost_total numeric not null default 0,
  gross_profit numeric not null default 0,
  gross_profit_rate numeric,
  unbilled_amount numeric not null default 0,
  unpaid_cost_amount numeric not null default 0,
  transaction_count integer not null default 0,
  status text not null check (status in ('ok', 'low_margin', 'red')),
  created_at timestamptz not null default now()
);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  diagnosis_run_id uuid not null references public.diagnosis_runs(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  project_name text,
  alert_type text not null,
  severity text not null check (severity in ('high', 'medium', 'low', 'info')),
  message text not null,
  amount numeric,
  created_at timestamptz not null default now()
);

create table public.validation_issues (
  id uuid primary key default gen_random_uuid(),
  upload_id uuid not null references public.uploads(id) on delete cascade,
  diagnosis_run_id uuid references public.diagnosis_runs(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  row_number integer,
  issue_type text not null check (issue_type in ('error', 'warning', 'info')),
  issue_code text not null,
  field_name text not null,
  message text not null,
  raw_value text,
  created_at timestamptz not null default now()
);

create table public.similar_project_names (
  id uuid primary key default gen_random_uuid(),
  diagnosis_run_id uuid not null references public.diagnosis_runs(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  project_name_a text not null,
  project_name_b text not null,
  similarity_score numeric not null,
  message text not null,
  created_at timestamptz not null default now()
);

create table public.ai_comments (
  id uuid primary key default gen_random_uuid(),
  diagnosis_run_id uuid not null references public.diagnosis_runs(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  provider text not null default 'deepseek',
  model text,
  input_json jsonb not null default '{}'::jsonb,
  output_json jsonb not null default '{}'::jsonb,
  overall_summary text,
  status text not null check (status in ('generated', 'failed')),
  error_message text,
  created_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  diagnosis_run_id uuid not null references public.diagnosis_runs(id) on delete cascade,
  stripe_payment_intent_id text,
  stripe_checkout_session_id text,
  amount numeric not null,
  currency text not null,
  status text not null check (status in ('pending', 'succeeded', 'failed')),
  created_at timestamptz not null default now()
);

create table public.report_outputs (
  id uuid primary key default gen_random_uuid(),
  diagnosis_run_id uuid not null references public.diagnosis_runs(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  report_type text not null default 'excel',
  file_path text not null,
  created_at timestamptz not null default now()
);

insert into storage.buckets (id, name, public)
values ('project-uploads', 'project-uploads', false)
on conflict (id) do nothing;

create or replace function public.is_company_member(target_company_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.company_users
    where company_id = target_company_id and user_id = auth.uid()
  );
$$;

alter table public.companies enable row level security;
alter table public.profiles enable row level security;
alter table public.company_users enable row level security;
alter table public.uploads enable row level security;
alter table public.uploaded_rows enable row level security;
alter table public.diagnosis_runs enable row level security;
alter table public.project_summaries enable row level security;
alter table public.alerts enable row level security;
alter table public.validation_issues enable row level security;
alter table public.similar_project_names enable row level security;
alter table public.ai_comments enable row level security;
alter table public.payments enable row level security;
alter table public.report_outputs enable row level security;

create policy "profiles self" on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
create policy "company users self" on public.company_users for select using (user_id = auth.uid());
create policy "companies member access" on public.companies for all using (public.is_company_member(id)) with check (public.is_company_member(id));

create policy "uploads company access" on public.uploads for all using (public.is_company_member(company_id)) with check (public.is_company_member(company_id));
create policy "uploaded rows company access" on public.uploaded_rows for all using (public.is_company_member(company_id)) with check (public.is_company_member(company_id));
create policy "diagnosis runs company access" on public.diagnosis_runs for all using (public.is_company_member(company_id)) with check (public.is_company_member(company_id));
create policy "project summaries company access" on public.project_summaries for all using (public.is_company_member(company_id)) with check (public.is_company_member(company_id));
create policy "alerts company access" on public.alerts for all using (public.is_company_member(company_id)) with check (public.is_company_member(company_id));
create policy "validation issues company access" on public.validation_issues for all using (public.is_company_member(company_id)) with check (public.is_company_member(company_id));
create policy "similar names company access" on public.similar_project_names for all using (public.is_company_member(company_id)) with check (public.is_company_member(company_id));
create policy "ai comments company access" on public.ai_comments for all using (public.is_company_member(company_id)) with check (public.is_company_member(company_id));
create policy "payments company access" on public.payments for all using (public.is_company_member(company_id)) with check (public.is_company_member(company_id));
create policy "report outputs company access" on public.report_outputs for all using (public.is_company_member(company_id)) with check (public.is_company_member(company_id));

create policy "project uploads company access"
on storage.objects for all
using (
  bucket_id = 'project-uploads'
  and public.is_company_member(((storage.foldername(name))[1])::uuid)
)
with check (
  bucket_id = 'project-uploads'
  and public.is_company_member(((storage.foldername(name))[1])::uuid)
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_company_id uuid;
begin
  insert into public.profiles (id, email, name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;

  insert into public.companies (name, industry)
  values (coalesce(new.raw_user_meta_data->>'company_name', '未設定の会社'), 'creative_services')
  returning id into new_company_id;

  insert into public.company_users (company_id, user_id, role)
  values (new_company_id, new.id, 'owner');

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

