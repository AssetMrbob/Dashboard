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
| SPV To-do date filter | Production Chrome | PASS: Besok selected, URL `d=2026-12-04`, heading 4 Dec | Browser AX, 3 Dec |
| SPV team detail | Production Chrome | FAIL: clicking Tim Sosmed crashed to global error screen twice; B003 | Browser AX, 3 Dec |
| SPV Team Report | Production Chrome | PASS: Sosmed tab reduced displayed team total from 10 to 5; issue history empty state loaded | Browser AX, 3 Dec |
| Target KPI | Production Chrome | PASS: target table and validation tab rendered; no write tested | Browser AX, 3 Dec |
| Content Calendar | Production Chrome | PASS: December empty state and table view rendered | Browser AX, 3 Dec |
| QC | Production Chrome | PASS: 4 records and a revision detail with history rendered; media playback unavailable for inspected item, root cause unconfirmed | Browser AX, 3 Dec |
| Instagram Analytics | Production Chrome | PASS: summary, content list, and content detail rendered; unavailable retention displayed as dash | Browser AX, 3 Dec |
| TikTok Analytics | Production Chrome | PASS: summary rendered; unavailable retention displayed as dash | Browser AX, 3 Dec |
| Booking | Production Chrome | PASS: empty list and add form rendered; save disabled for invalid input; form canceled | Browser AX, 3 Dec |
| Weekly Target | Production Chrome | PARTIAL: empty projects page rendered; archive action outcome not verified | Browser AX, 3 Dec |
| Marketing Request | Production Chrome | PASS: 125 requests loaded, Waiting filter showed 16, legacy detail opened | Browser AX, 3 Dec |
| Leader Sosmed overview | Production Chrome, real session | PARTIAL: 5 Sosmed members and team metrics rendered; timeline still showed 30 Nov fixture legend (B001) | Browser AX, 3 Dec |
| Leader Sosmed member detail | Production Chrome | PASS: Dewi detail and summary metrics rendered | Browser AX, 3 Dec |
| Leader Sosmed member KPI tab | Production Chrome | FAIL: live detail showed fixture-based “Target KPI belum diatur”; B004 | Browser AX, 3 Dec |
| Leader Sosmed discipline insight | Production Chrome | FAIL: clicking live insight crashed to global error screen; B005 | Browser AX, 3 Dec |
| Leader Sosmed To-do scope | Production Chrome | PASS: only own account and four Sosmed members selectable; selecting Cindy changed filter | Browser AX, 3 Dec |
| Leader Sosmed Team Report scope | Production Chrome | PASS: 5 Sosmed members shown; Marketing tab disabled | Browser AX, 3 Dec |
| Leader Sosmed Target KPI scope | Production Chrome | PASS: member selector listed only Dewi, Cindy, Mario, Sulton, Zakki; page marked read-only | Browser AX, 3 Dec |
| Leader Marketing overview | Production Chrome, real session | PARTIAL: five Marketing members and team metrics rendered; timeline still showed 30 Nov fixture legend (B001) | Browser AX, 3 Dec |
| Leader Marketing To-do scope | Production Chrome | PASS: selector showed Saya, Ajib, Alin, Amar, Reni only | Browser AX, 3 Dec |
| Leader Marketing Team Report scope | Production Chrome | PASS: Sosmed tab disabled, Marketing total five | Browser AX, 3 Dec |
| Leader Marketing Target KPI scope | Production Chrome | PASS: selector showed Ilham, Ajib, Alin, Amar, Reni only; target page marked read-only | Browser AX, 3 Dec |
| Staff Sosmed overview | Production Chrome, real session | PASS: personal metrics, active KPI indicators, output status, and discipline history rendered | Browser AX, 3 Dec |
| Staff Sosmed Laporan Harian navigation | Production Chrome | BLOCKED: URL changed to `/preview-dashboard/reporting-v3`, but page content did not become observable during check | Browser AX, 3 Dec |
| Staff Marketing overview | Production Chrome, real session | PASS: personal metrics, Marketing KPI indicators, and late-report state after 16:30 rendered | Browser AX, 3 Dec |
| Staff Marketing To-do navigation | Production Chrome | BLOCKED: URL changed to `/preview-dashboard/todo-v3`, but page content still reflected prior dashboard during check | Browser AX, 3 Dec |

## Module coverage

| Module | Functional | Data | Permission | Reason |
|---|---|---|---|---|
| SPV overview and team detail | FAIL: B003 | FAIL: B001 | PARTIAL | Real SPV session only; local fixes not deployed |
| Public request | PARTIAL | NOT RUN | PARTIAL | Validation only |
| Authentication | PARTIAL | N/A | PARTIAL | Anonymous redirect only |
| Leader Sosmed | FAIL: B005 | FAIL: B001/B004 | PARTIAL | Real session; overview, member, To-do, Team Report, KPI scope checked; writes not tested |
| Leader Marketing | PARTIAL | FAIL: B001 | PARTIAL | Real session; overview and team-scoped filters checked; writes not tested |
| Staff Sosmed | PARTIAL | PARTIAL | PARTIAL | Real session; overview checked, reporting navigation unresolved; writes not tested |
| Staff Marketing | PARTIAL | PARTIAL | PARTIAL | Real session; overview checked, To-do navigation unresolved; writes not tested |
| To-do | PARTIAL | PARTIAL | PARTIAL | SPV member and date filters tested; CRUD not tested |
| Target KPI, Weekly Target | PARTIAL | PARTIAL | PARTIAL | Read-only SPV views; writes and persistence not tested |
| Daily Report, Projects | NOT RUN | NOT RUN | NOT RUN | No safe test data/staging |
| Marketing Request, QC, Calendar | PARTIAL | PARTIAL | PARTIAL | Read-only SPV filters and details; writes not tested |
| Scripts, Shared Editor | NOT RUN | NOT RUN | NOT RUN | No authenticated flow verified |
| Team Issues, Booking | PARTIAL | PARTIAL | PARTIAL | Read-only SPV views; writes not tested |
| Notifications | NOT RUN | NOT RUN | NOT RUN | No authenticated flow verified |
| Instagram, TikTok | PARTIAL | PARTIAL | PARTIAL | Read-only SPV views; data reconciliation not completed |
| Metricool, Retention, Ads/Leads, Inbox | NOT RUN | NOT RUN | NOT RUN | No authenticated flow verified |
| Reporting, Leaderboard, Members, Settings | NOT RUN | NOT RUN | NOT RUN | No authenticated flow verified |

These are coverage labels, not end-to-end PASS claims. The production UI checks used existing sessions for all five roles and did not create or change operational records. The Staff navigation checks remained inconclusive; no application defect is inferred from the browser observation alone. Trend Radar and Quick Overview redesign remain out of scope.
