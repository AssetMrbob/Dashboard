# QA data tracker

## 3 December continuation

| Table | Record ID | Module | Created by / at | Related IDs | Storage files | Notifications | KPI effect | Cleanup status |
|---|---|---|---|---|---|---|---|---|
| `todos` | `8bc3e556-c391-4b83-a589-16c7d8bec4fe` | Staff Sosmed To-do create/edit | Cindy / 3 Dec 2026 13:51 UTC | none observed | none | not independently verified | undone task, no completed-output effect | Exact ID and title deleted; zero matching QA rows verified |

| `todos` | `d18eb05d-bb13-46aa-9cba-f83729178ac3` | Leader Sosmed To-do CRUD | Dewi (Leader Sosmed) / 3 Dec 2026 14:26 UTC | none | none | 0 new (87 before/after) | none | Deleted via UI; 0 rows remain; todos total back to baseline 2 |

The section below records the earlier inventory checkpoint and predates this test.

No records, files, notifications or Auth users were created by this QC run as of 3 December 2026. `todos.title LIKE 'QA_V3_%'` and `marketing_requests.title LIKE 'QA_V3_%'` both returned 0 at inventory time; these checks do not assert that all historical QA data is absent.

| Table | Record ID | Module | Created by / at | Related IDs | Storage files | Notifications | KPI effect | Cleanup status |
|---|---|---|---|---|---|---|---|---|
| — | — | — | — | — | — | — | — | No QA data created |

Record IDs and relationships must be logged at creation time. Cleanup may target only those exact IDs after foreign-key and trigger checks. No bulk pattern delete.
