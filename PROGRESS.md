# Phase D Progress — Availability Integration & Weekly Summary

- [x] 1. Availability pure service functions (`getFreeWindows`, `isOutsideAvailability`, `findFreeSlots`, day converter)
- [x] 2. Availability windows API, suggest-slots API, and `outsideAvailability` on task create/update/move
- [x] 3. Weekly summary service (`computeWeekSummary`) and `GET /api/summary/week`
- [x] 4. Backend Jest tests (availability, slots, weekly summary, day-number converter)
- [ ] 5. Calendar UI: study-hours shading, warning banner/toast, clock marker, Suggest a time, Study hours rename
- [ ] 6. Weekly summary page (`/summary`, Navbar link, Dashboard "This week" card)
- [ ] 7. Final check: run `npm --prefix server test` and `npm --prefix client run build`, verify checklist
