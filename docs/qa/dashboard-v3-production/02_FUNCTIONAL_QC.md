# Functional QC

## Executed browser checks

| Case | Environment | Result | Evidence |
|---|---|---|---|
| Anonymous `/` | Production IAB | PASS: redirect to `/login` | Browser AX, 3 Dec |
| Anonymous `/preview-dashboard/spv-v3` | Production IAB | PASS: 404 page | Browser AX, 3 Dec |
| Public `/form-request` | Production IAB | PASS: form rendered | Browser AX, 3 Dec |
| Empty public request submit | Production IAB | PASS: required name validation; no mutation | Browser AX, 3 Dec |
| SPV `/preview-dashboard/spv-live` | Production Chrome, real session | FAIL: reporting timeline uses 30 Nov fixture despite 3 Dec page date | Browser AX, 3 Dec |
| SPV To-do navigation | Production Chrome | PASS: page rendered after load | Browser AX, 3 Dec |
| SPV To-do member filter | Production Chrome | PASS: selecting Dewi changed toggle state | Browser AX, 3 Dec |
| SPV To-do date filter | Production Chrome | BLOCKED: browser control failed; no result observed | Browser control, 3 Dec |

## Module coverage

| Module | Functional | Data | Permission | Reason |
|---|---|---|---|---|
| SPV overview | PARTIAL | FAIL: B001 | PARTIAL | Real SPV session only |
| Public request | PARTIAL | NOT RUN | PARTIAL | Validation only |
| Authentication | PARTIAL | N/A | PARTIAL | Anonymous redirect only |
| Leader Marketing, Leader Sosmed | NOT RUN | NOT RUN | NOT RUN | No role sessions |
| Staff Marketing, Staff Sosmed | NOT RUN | NOT RUN | NOT RUN | No role sessions |
| To-do | PARTIAL | NOT RUN | PARTIAL | SPV page and member filter only |
| Daily Report, KPI, Weekly Target, Projects | NOT RUN | NOT RUN | NOT RUN | No safe test data/staging |
| Marketing Request, QC, Calendar, Scripts, Shared Editor | NOT RUN | NOT RUN | NOT RUN | No safe test data/staging |
| Team Issues, Booking, Notifications | NOT RUN | NOT RUN | NOT RUN | No safe test data/staging |
| Social Analytics, Metricool, Retention, Ads/Leads, Inbox | NOT RUN | NOT RUN | NOT RUN | No authenticated flow verified |
| Reporting, Leaderboard, Members, Settings | NOT RUN | NOT RUN | NOT RUN | No authenticated flow verified |

These are coverage labels, not PASS claims. Trend Radar and Quick Overview redesign remain out of scope.
