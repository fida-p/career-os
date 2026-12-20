# CareerOS — Batch A: secure database foundation

> Historical task snapshot. See [development progress](development-progress.md) for subsequent implementation, verification and deployment status.

Original status: SQL draft and local security test suite. **Not applied to a Supabase project. Tests require an actual disposable Supabase PostgreSQL environment.** This is a replacement for the invalid, never-executed initial draft. It does not complete FR-01, FR-02, FR-20 or NFR-01.

## Scope and decisions

- Supabase Free is the intended host; no paid plan or additional server is approved. Email/password authentication, manual owner creation, no public signup or anonymous sign-in.
- `careeros_private.owner_registry` is a singleton (zero or one row). Only a privileged administrator may provision it. It starts empty. Do not expose `careeros_private` in Data API settings. The client can execute only the boolean owner check and timezone validator, not read or change the registry.
- `public.profiles`: current profile keyed directly by the Auth UUID; no duplicated email. Timezone is optional until configured and validated against PostgreSQL's timezone names. Goals have kinds, statuses and optional deadlines. No actual owner details or goals seeded.
- `public.study_capacity_plans`: effective-dated weekly cap in integer minutes; no default or fabricated availability. `public.daily_availability`: per-plan ISO weekday budgets (Monday=1), validated to 0–1440 minutes, with composite owner/plan foreign key. No plan = unconfigured. A zero limit = explicitly unavailable. Daily budget sum and weekly cap are independent limits; the effective weekly budget cannot exceed either. Missing weekdays are unconfigured, not implicitly available. On onboarding require all seven weekdays before treating a plan as ready; perform plan + weekday changes atomically in the later service/RPC. For material capacity changes create a new effective-dated plan with copied/edited day budgets, retain the old plan. Updates to an existing plan are allowed for explicit corrections; immutable audit trails for material profile/goal changes remain outstanding before full FR-02 verification.
- Date-based effective dates and target dates use the owner's local calendar. Audit timestamps use `timestamptz`; updates set `updated_at` automatically. Actual study/revision time is not stored in profiles; later StudySession records are authoritative. No task, revision, course or attachment data is created in this batch.

## Authorization

All four public tables have RLS and explicit grants. Client access requires both the authenticated UUID matching the protected registry and the record's `user_id` matching that UUID. `careeros_private.is_owner()` uses `SECURITY DEFINER` with an empty search path, fully qualified relation/function references, limited execution and no caller-supplied identity. The helper and migration objects must be owned by the privileged migration role. The registry has RLS and no client policies. Anonymous access is revoked. Only selected columns may be inserted or updated by the authenticated role; owner IDs, primary keys and creation timestamps cannot be updated. Direct deletion is intentionally denied for this initial batch (goals may be archived). Confirmed delete/restore and account retirement workflows require later design and testing; privileged administrators can still bypass RLS. Do not use secret/service-role keys in frontend code. Do not treat RLS as a substitute for protecting administrator access.

## Administrative provisioning (later, after migration approval and local test pass)

1. Create a fresh Supabase project on the Free plan. Disable public signup and anonymous sign-ins. Do not add private schemas to the Data API exposed schema list. Verify configuration in the dashboard.
2. Create your sole Auth user through the privileged Auth dashboard and obtain its UUID there. Do not place personal details or UUID in tracked source, test fixtures or chat. Keep the database password private.
3. In the privileged SQL editor, replace the placeholder below locally with the actual Auth UUID and execute once. An incorrect or second UUID fails (foreign key or singleton constraint). There is deliberately no automatic provisioning trigger and no client provisioning endpoint.

```sql
insert into careeros_private.owner_registry (user_id)
values ('REPLACE_WITH_ACTUAL_AUTH_UUID'::uuid);
```

4. Only after this, sign in as the owner; the application can create the profile through the ordinary authenticated API. Never allow arbitrary account deletion or registry replacement from the client. Owner recovery/transfer requires a separately approved administrative process.

## Testing (before hosted use)

Use an isolated, fresh local Supabase database with no personal data. The SQL file `supabase/tests/001_owner_profile_security.sql` uses pgTAP and synthetic Auth users inside a rollback transaction. Run with the supported local CLI test runner after local migration setup; check the output for all assertions passing. No hosted test run is authorized. A successful `git diff --check` is not SQL validation. Review any Supabase schema grants and confirm real API tests using an anonymous request, a non-owner test account and the provisioned owner in a disposable environment. Test failed writes, timezone validation, ownership transfers, singleton enforcement, and cleanup. SQL test execution, hosted setup, real Auth session tests, frontend integration, and full backup/restore are all pending.

References: https://supabase.com/docs/guides/database/postgres/row-level-security ; https://supabase.com/docs/guides/database/postgres/testing-row-level-security ; https://supabase.com/docs/guides/auth/managing-user-data
