# QA data tracker

## 3 December continuation

| Table | Record ID | Module | Created by / at | Related IDs | Storage files | Notifications | KPI effect | Cleanup status |
|---|---|---|---|---|---|---|---|---|
| `todos` | `8bc3e556-c391-4b83-a589-16c7d8bec4fe` | Staff Sosmed To-do create/edit | Cindy / 3 Dec 2026 13:51 UTC | none observed | none | not independently verified | undone task, no completed-output effect | Exact ID and title deleted; zero matching QA rows verified |

| `todos` | `d18eb05d-bb13-46aa-9cba-f83729178ac3` | Leader Sosmed To-do CRUD | Dewi (Leader Sosmed) / 3 Dec 2026 14:26 UTC | none | none | 0 new (87 before/after) | none | Deleted via UI; 0 rows remain; todos total back to baseline 2 |
| `marketing_requests` | `795184a6-71ba-4842-8e4d-886e3ce3f68c` | Public Form Request (session: Leader Marketing browser) | QA_V3_Tester / 3 Dec 2026 14:37 UTC | notification `cf25c49e-79db-41e4-a76c-442bca658f4b` (trigger, 'Request baru menunggu crosscheck') | none | 1 created, deleted by exact ID; no push job | none | Request + notification deleted; counts back to 125/87; audit_log 777→779 retained (append-only, protected) |
| `daily_reports` | `1fd20ff1-ffb0-414a-8843-2fef5411ddfc` | Staff Marketing (Alin) Daily Report | Alin / 3 Dec 2026 14:40 UTC | notifications `40159cf1-731b-4628-b8be-58b8561e0012`, `843635fc-7a55-441a-89cc-9e6f0a1372a8` ('Laporan harian masuk', to leader/SPV); push job `ae2bd8a7-f61c-4adf-9842-62a3e6b0da77` (pending, device 020ae40d…) | none | 2 created, 1 push job pending at cleanup (not observed dispatched) | marked 'Terlambat' (after 16:30); realisasi unchanged (0 rows) | Job, 2 notifications and report deleted by exact ID; counts back to 0 reports/87 notifications/audit 779 |
| `marketing_requests` | `053fb3da-5ef0-4c6f-8c1f-32ca0b8054f3` | SPV crosscheck update (row inserted via SQL as target) | SQL insert 14:43 UTC; UI update 14:44 UTC (SPV session) | notification `23e026f2-6f24-46e9-aa6d-026464a860af` (insert trigger) | none | 1 (insert); update produced none; 0 push jobs; 0 projects | none | Request + notification deleted by exact ID; counts 125/87; audit_log 779→782 retained (append-only) |
| `projects` | `20dc9e77-7049-4c8e-83e5-b10406482245` | SPV Project lintas tim (REV-005/006) | SPV session / 3 Dec 2026 16:07 UTC | `project_members` fc21dee2-..., 944be484-...; `project_tasks` f0972472-... (`QA_V3_TUGAS_MINGGUAN`) | none | 2 created ('Kamu ditambahkan ke project': b6dcff7f-..., 75a62451-...), deleted by exact ID; no push job observed | none | Project, 2 members, 1 task, 2 notifications deleted; counts 0/0/0/87; audit_log 802→804 retained (append-only) |

The section below records the earlier inventory checkpoint and predates this test.

No records, files, notifications or Auth users were created by this QC run as of 3 December 2026. `todos.title LIKE 'QA_V3_%'` and `marketing_requests.title LIKE 'QA_V3_%'` both returned 0 at inventory time; these checks do not assert that all historical QA data is absent.

| Table | Record ID | Module | Created by / at | Related IDs | Storage files | Notifications | KPI effect | Cleanup status |
|---|---|---|---|---|---|---|---|---|
| — | — | — | — | — | — | — | — | No QA data created |

Record IDs and relationships must be logged at creation time. Cleanup may target only those exact IDs after foreign-key and trigger checks. No bulk pattern delete.
| kpi_realisasi 7ba9e35d-b933-4ac1-aabf-c6214b2ddce6 | QA_V3_KPI_20261203_SPV_VALIDATE | DELETED |
| notifications 4d18529a-7eca-4356-a237-53981a60b87b | trigger "KPI divalidasi" | DELETED |
| content_items e729880c-6337-4f13-8a66-0d8f1153768b | QA_V3_CAL_20261203_SPV | DELETED |
| qc_items 7bf591b0-324c-4d04-85b6-76e98a0c2a67 | QA_V3_QC_20261203_SPV | DELETED |
| notifications 7ab40b6c-ff2a-496f-ae04-be34b01b099c | trigger Pengajuan QC | DELETED |
| take_bookings 635f70be-c655-4d1f-a7fc-106ad653f0fe | QA_V3_BOOK_20261203_SPV | DELETED |
| qc_items 544341c5-bd62-415c-86f0-1fecb0eaec76 | QA_V3_QC_20261203_LEADER | DELETED |
| qc_rounds 88b5d971-26ea-42c6-82fc-4c08b6f5eacc | QA | DELETED |
| notifications 155803b2-51df-4b38-a499-e64e08f984d0, a6670a23-a90a-45c7-9273-8aa989c611a2 | QA | DELETED |
| creative_push_jobs b71b4778-dfe2-4849-b798-90f5ae72706a | QA push | DELETED |
| projects 911ebda4-eaa7-416f-92bb-f123e6a6ab50 | QA_V3_PROJ_20261203_LEADER | DELETED |
| todos 02815b66-8322-44ad-a46c-2672875de34d | QA_V3_TODO_20261203_LEADER | DELETED |
| notifications af0c411d-7d81-446c-b4cd-0cdb4cf6763c | trigger to-do ditugaskan | DELETED |
| qc_items 10e5b3d7-9e51-4672-b89c-4215ffde8b55 + qc_rounds 248d17e8-66ce-4c43-a363-2ddc5a89632f | QA_V3_QC_DEWI | DELETED |
| notifications a7374f47-6639-4b30-afc3-01338cd83ecb (+ notifikasi keputusan QC ke Dewi) | QA | DELETED |
| content_items cebe9fc2-4a36-4d22-8d91-dda002cefa24 | QA_V3_CONTENT_DEWI | DELETED |
| storage konten/fc21dee2-c898-4271-950a-9d7bf0cee6a5/c0b4bf70-19e7-4420-a3ed-a606d3b86d89.webp | thumbnail uji | MASIH ADA (yatim, hapus manual di Storage) |
| projects ed7a1dca-b090-4d2f-8f8e-c3bfaada15d8, project_tasks c3f037bc-24c6-4309-a3bf-480110de67c0 | QA Alin | DELETED |
| kpi_indicators 2671ca09-c4ee-44cd-a6ed-51da3661527f | target diubah 2->3->2 | DIKEMBALIKAN (updated_at berubah) |
| qc_items 2b17ad9d-83a7-4b86-ba4a-1aaeb2153163 | QA_V3_QC_ANNOT | DELETED |
| marketing_requests 76c61444-15df-45fb-a3f2-6f23532eb33f | QA_V3_REQUEST_ILHAM | DELETED |
| projects 59995ac3-8c98-4b02-8538-7b846633af18 | QA_V3_PROJECT_ILHAM | DELETED |
| projects 17acc859-9f8b-46d0-bc69-ddad525d4a81 | QA_V3_PROJECT_SPV_LINTAS | DELETED |
