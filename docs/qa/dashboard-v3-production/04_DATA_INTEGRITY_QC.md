# Data integrity QC

- Production read-only metadata: 32 `public` tables inspected, all with `rowsecurity=true`; booking RPCs exist; `booking_private.slots` has `EXCLUDE USING gist (slot_key WITH =, slot WITH &&)`.
- Local `npm run test:rls` passed using a temporary PostgreSQL cluster, including V3 collaboration and editor checks.
- No production create/edit/delete was attempted. UI/database readback, refresh, second-account access, concurrent writes, and cleanup are NOT RUN.
- B001 was a display source mismatch: live timeline used fixture members/dates/reports. The local fix supplies already loaded live data; it does not alter stored records or KPI formulas.
- Booking migration version differs between repository and production history. The matching name and structural objects suggest it was applied under a different version, but SQL-level equivalence remains unverified.
