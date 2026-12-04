# Multi-room Selection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let one booking contain quantities for multiple configured room types.

**Architecture:** Introduce a canonical `RoomSelection[]` value in the room-pricing domain, carry it through the booking request and record, persist it as JSONB, and use it for customer/admin/email/Stripe output. Preserve the legacy single-room fields only as a read compatibility path.

**Tech Stack:** TypeScript, React, Next.js 16 App Router, Node test runner, Supabase/Postgres, Stripe

**Spec:** `docs/superpowers/specs/2026-12-04-multi-room-selection-design.md`

## Global Constraints

- Hide room types whose configured price is zero.
- Require at least one room when the tour offers positive-priced rooms.
- Preserve existing `room_type` and `room_count` historical data.
- Do not disturb concurrent inquiry changes in the dirty worktree.

---

### Task 1: Room selection domain

**Files:** Modify `test/room-types.test.ts` and `src/lib/room-pricing.ts`.

- [ ] Add failing tests for canonical multi-room validation, duplicate/unavailable rejection, legacy conversion, and summed totals.
- [ ] Run `npm test -- test/room-types.test.ts` and confirm the new assertions fail for missing APIs.
- [ ] Add `RoomSelection`, normalization/validation, legacy conversion, and total calculation helpers.
- [ ] Re-run the focused test and confirm it passes.

### Task 2: Booking contract and persistence

**Files:** Modify `test/tour-booking.test.ts`, `test/booking-confirmation-persistence.test.ts`, `src/lib/payment-domain.ts`, `src/lib/tour-booking-request.ts`, `src/types/cms.ts`, `src/lib/booking-records.ts`, `src/lib/supabase-bookings.ts`; create `supabase/migrations/202612040003_booking_room_selections.sql`.

- [ ] Add failing tests proving request parsing and JSONB persistence round-trip multiple selections while historical rows remain compatible.
- [ ] Run the focused tests and confirm expected failures.
- [ ] Carry `roomSelections` through validation, record mapping, booking creation, and migration.
- [ ] Re-run the focused tests and confirm they pass.

### Task 3: Booking UI and checkout

**Files:** Modify `src/components/tour/tour-booking-page.tsx`, `src/components/tour/tour-booking-page.module.css`, `src/app/api/bookings/route.ts`, `src/app/api/checkout/route.ts`, and `test/tour-booking.test.ts`.

- [ ] Add failing integration assertions for independent quantities and one Stripe line item per selection.
- [ ] Run the focused test and confirm expected failure.
- [ ] Render quantity rows, submit selections, calculate the sum, validate server-side, and create Stripe line items.
- [ ] Re-run the focused test and confirm it passes.

### Task 4: Admin and email output

**Files:** Modify `test/booking-confirmation-template.test.ts`, `test/booking-inquiry.test.ts`, `src/lib/booking-confirmation-template.ts`, `src/lib/booking-confirmation-delivery.ts`, `src/lib/booking-inquiry-template.ts`, `src/lib/booking-inquiry-delivery.ts`, and `src/components/bookings-workspace.tsx`.

- [ ] Add failing tests for multiple room lines in customer and admin emails.
- [ ] Run focused tests and confirm expected failures.
- [ ] Render canonical selections with legacy fallback in every downstream consumer.
- [ ] Re-run focused tests and confirm they pass.

### Task 5: Verification

- [ ] Run `npm test` and confirm zero failures.
- [ ] Run `npm run lint` and record errors separately from pre-existing warnings.
- [ ] Run `npm run build` and confirm a successful production build.
