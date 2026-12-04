alter table public.bookings
  add column if not exists inquiry_message text,
  add column if not exists inquiry_submitted_at timestamptz,
  add column if not exists inquiry_email_sent_at timestamptz,
  add column if not exists inquiry_email_id text,
  add column if not exists inquiry_email_error text;

create index if not exists bookings_inquiry_submitted_at_idx
  on public.bookings(inquiry_submitted_at desc)
  where inquiry_submitted_at is not null;
