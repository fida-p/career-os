# Learning evidence and career workspace — historical milestone

For the broader current release candidate and updated migration/backup guidance, see [final release guide](final-release.md).

This additive release candidate extends the existing v0.1 workspace. It is not a claim that the entire Master PRD is implemented. The existing owner, roadmap versions, tasks, notes, spaced-repetition records, course progress and signed v1 backup history are preserved. No live database or published site was changed.

## What is new

- Review / Assessments: an owner-authored question bank attached to published roadmap topics, immutable exact-text or manual rubric attempts, answer reveal after submission, and explicit assistance.
- Review / Competency: self-assessed L0–L5 history with an attempt or study-session link and a rationale; L3 needs independent evidence, L4–L5 require session evidence. This is evidence-linked self-assessment, not independent certification.
- Review / Mistakes: linked mistake, cause, corrective action, reassessment date and append-only correction history.
- Insights: 7/30-day actual minutes versus the current task plan, open corrective work, deterministic planning suggestions and saved period reviews. No artificial completion percentages or automated rescheduling.
- Build: portfolio projects, success criteria, milestone history, evidence and repository links.
- Career: job descriptions and required/preferred skills, tracked application events and follow-up dates; interview records with feedback and next practice.
- Signed archive format v2 includes the new tables, including private answer keys. A signed v1 archive remains eligible for restore into a completely empty authorized workspace. Both formats contain private learning information; store securely.

## Release gate

1. Review the two additive migrations `20261222000100_learning_career.sql` and `20261222000200_backup_v2.sql` alongside the existing schema. Confirm all previous migrations are already applied and unchanged. If not, stop and establish the actual baseline first.
2. Run `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`. Run Supabase database tests against a disposable database with synthetic accounts only. Verify GitHub Actions at the exact release commit.
3. In a non-production project, provision the owner, disable public signup and anonymous access, keep the private schema outside PostgREST, and set only the HTTPS project URL and publishable key in the frontend. Exercise the new routes, save and reload every record, compare exact/rubric grading, reject unauthorized access, verify mobile and dark mode, and restore backup v2 to an empty disposable target. Validate an old signed v1 archive separately.
4. Before any production operation obtain owner approval, verify a fresh independent administrative backup, escrow the signing key privately, and verify actual migration history. The historical v0.1 release scripts are intentionally pinned to the original schema and must not be reused on this checkout. Review a new migration dry run; only the two additive migration files should be pending for a v0.1 installation. Do not apply if that differs.
5. Apply the approved migration pair to the intended project through its trusted administrator; verify grants, counts of pre-existing records, owner access and recovery. Then build the static site with the approved publishable configuration using `npm run build:pages` and deploy through the existing hosting process. Confirm the same origin, restrictive headers and normal authenticated workflows. Do not expose any database password, signing key, or service-role credential.
6. If frontend acceptance fails, retain the previous published frontend; the additive schema remains backward-compatible. An archive v2 should be kept as exported; an old frontend may not recognize v2. Database rollback requires an administrator-reviewed recovery plan, never deleting user records or reversing migrations blindly.

## Still outside this candidate

Automated diagnostic progression, a coding runtime, mathematical expression checking, adaptive automatic calendar rebalancing, objective-level verified competency, automated project/JD skill matching and gap scoring, advanced analytics, external internship feeds, and an AI mentor with a chosen provider remain distinct PRD work. No credentials, paid services, synthetic progress, or placeholder buttons are added for those features.
