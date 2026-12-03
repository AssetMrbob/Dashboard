# Security audit

Production metadata confirms RLS is enabled on 32 inspected `public` tables. Booking private overlap exclusion and expected RPC names exist. Local RLS runner passed. Anonymous root redirect and preview 404 were observed in browser.

These checks do not prove policy correctness for five roles, storage objects, direct object access, or privilege escalation. No real-user production mutation or adversarial access probe was performed. Security status is **partial / unverified**.
