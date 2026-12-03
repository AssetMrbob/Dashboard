# Role permission matrix

`?` means **not verified**; it does not mean denied. `V` means a view was observed. Create/edit/delete/approve/assign/export are not verified for any role.

| Role | Overview | Public request | Other modules | API/RPC/RLS impersonation |
|---|---|---|---|---|
| Anonymous | Redirect observed | V, empty submit validation | ? | ? |
| SPV | V, timeline bug B001 | ? | ? | ? |
| Leader Marketing | ? | ? | ? | ? |
| Leader Sosmed | ? | ? | ? | ? |
| Staff Marketing | ? | ? | ? | ? |
| Staff Sosmed | ? | ? | ? | ? |

Production metadata shows RLS enabled on every inspected `public` table, but that alone does not prove role isolation. Local RLS test runner passed. Cross-team and object-ID probes require authenticated role sessions and disposable records.
