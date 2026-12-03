# Role permission matrix

`?` means **not verified**; it does not mean denied. `V` means a view was observed. Create/edit/delete/approve/assign/export are not verified for any role.

| Role | Overview | Public request | Other modules | API/RPC/RLS impersonation |
|---|---|---|---|---|
| Anonymous | Redirect observed | V, empty submit validation | ? | ? |
| SPV | V, timeline bug B001, team detail crash B003 | ? | Read-only views in functional matrix | ? |
| Leader Marketing | V, timeline bug B001 | ? | To-do and Target KPI selectors showed only Marketing; Team Report Sosmed tab disabled | ? |
| Leader Sosmed | V, timeline bug B001, insight crash B005 | ? | To-do and Target KPI selectors showed only Sosmed; Team Report Marketing tab disabled; member KPI fixture leak B004 | ? |
| Staff Marketing | V, personal Marketing KPI indicators | ? | Personal To-do and Daily Report form loaded; no submission | ? |
| Staff Sosmed | V, personal Sosmed KPI indicators | ? | Personal Daily Report form loaded; no submission | ? |

Production metadata shows RLS enabled on every inspected `public` table, but that alone does not prove role isolation. Local RLS test runner passed. The observed Leader UI scope is only a UI check; direct URL, API, and object-ID probes remain unverified. Production mutations require disposable records or staging.
