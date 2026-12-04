# Multi-room Selection Design

## Goal

Allow a customer to book several configured room types in one tour booking. Each positive-priced room type has its own quantity, at least one room is required when rooms are offered, and zero quantities are omitted.

## Data model

The canonical booking value is `roomSelections: Array<{ roomType: RoomType; quantity: number }>`. Entries must use a known room type, contain a positive whole-number quantity, and contain no duplicate room types. The API validates the selection against the tour's positive prices.

Bookings persist the canonical array in a nullable `room_selections jsonb` column. Existing `room_type` and `room_count` columns remain readable for historical bookings. A historical single-room booking is exposed as one canonical selection when consumers need a unified view; new multi-room bookings write `room_selections` and do not depend on the legacy pair.

## Customer experience and pricing

The booking form renders one quantity input for every room type whose configured price is greater than zero. Inputs start at zero. Continuing is disabled until at least one quantity is positive. The review page lists each selected type, quantity, unit price, and the combined room total.

Both browser and server calculate the room total as the sum of `configured price × quantity` for every selection. The server remains authoritative and rejects unavailable, duplicate, malformed, or empty selections. Stripe receives one line item per selected room type.

## Downstream display

The admin booking panel, booking inquiry notification, and paid confirmation email list every selected room type and quantity. Legacy bookings continue to display their former single type/count.

## Verification

Tests cover normalization, validation, mixed-room totals, request parsing, persistence round-trips, migration shape, email rendering, and the booking UI/checkout integration. Full tests, lint, and production build must pass.
