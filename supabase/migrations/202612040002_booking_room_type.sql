alter table public.bookings
  add column if not exists room_type text
    check (room_type is null or room_type in ('single', 'double', 'triple', 'quad'));
