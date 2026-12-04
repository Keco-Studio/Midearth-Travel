alter table public.bookings
  add column if not exists room_selections jsonb
    check (room_selections is null or jsonb_typeof(room_selections) = 'array');
