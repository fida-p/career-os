# CareerOS — private, zero-new-paid-service release

This branch brings the daily learning and career workflow together. Keep the production owner database and hosting intact until the controlled rollout has been approved and tested. No API key, external model, paid dependency, job scraping or cloud execution service is required.

## Working workflows

- Plan: day/week/month, deterministic recovery preview of missed/deferred and conflicting work, deadline-first placement, explicit approval and atomic, revision-checked changes. Completed tasks and actual history never move.
- Learn and Review: versioned topics/objectives, notes and study evidence; exact, decimal/fraction, rubric assessments; bounded local arithmetic/logic practice with user-authored cases; evidence-linked topic and objective self-assessment, diagnostic-skip and re-entry decisions, correction journal and spaced repetition.
- Courses: existing course/enrollment/version history and mapped activities; weighted required progress, version-title comparison, manual progress reports, topic coverage versus ability, course suggestions from explicit mappings and recorded costs, fresh source-check history.
- Build: project milestones and linked architecture, implementation, test, deployment, documentation or demo artifacts; explicit failed/verified status and provenance; copy evidence-linked portfolio notes.
- Career: saved real job description and application timeline; user-confirmed role-to-topic mapping and L0–L5 evidence gaps, interview records, credential issuance/expiry and source checks, professional development cycles.
- Insights and Mentor: actual minutes, reviews, corrections, project and career next steps; five deterministic guidance modes. The mentor is deliberately not generative AI and never writes records or sends them outside CareerOS.
- Settings and recovery: owner-only access and compatible signed backups v1–v4; v4 includes the new learning, career, credential and course evidence tables.

## Design decisions and boundaries

No fabricated metrics, automated mastery, hiring probabilities or independent certification. Numeric grading checks finite decimal/fraction values rather than symbolic equivalence. Local coding runs a restricted expression language, not arbitrary programs; full code can be submitted and manually graded by rubric. Course coverage and suggestions are based on mapped content, not internet discovery; owner source checks are not platform verification. Job requirements are explicit recorded lists and owner-confirmed links; ambiguous matches are not guessed. Credential evidence is linked rather than an uploaded private file. Paid provider-based AI, online arbitrary code execution, live integration, external alerts, automatic applications and employer integration are not enabled.

The broad Master PRD also includes future/conditional and deeper variants (e.g. full exam sessions, automatic external feeds, symbolic algebra, multi-roadmap scheduling, private attachment storage and independently verified certification). This release is the usable zero-new-paid-service system; it is not a claim that every PRD variant is implemented.

## Verification and rollout

1. Review exact commit CI: frontend lint, typecheck, unit tests and production build; isolated Supabase SQL/RLS tests. The public-repository-only browser workflow uses standard runners, a disposable local PostgreSQL/PostgREST instance and fake authentication with synthetic records only. If it cannot run, do not claim authenticated browser acceptance.
2. Check the actual production migration list against the branch. There are eight new additive migrations after the v0.1 backup migration (20261222 suffixes 000100–000800). If some are already applied, apply only the verified pending suffixes in ascending order; stop on drift. Old production release scripts are intentionally pinned and must not be reused to push this schema.
3. Before any live change, get owner approval and a fresh independent verified database backup. Preserve signing-key escrow and exact migration history. Keep the private schema and service-role key out of the browser. Confirm authorization and owner identity in the intended environment.
4. On a disposable Supabase installation, test owner login, dashboard, saves, cross-device reload, unauthorized access, locale/timezone, mobile/desktop, and signed export/recovery. Use only the publishable key for frontend configuration.
5. Once approved, apply the pending additive migrations, verify grants and pre-existing record counts, then build using `npm run build:pages` with approved public config and deploy through the existing hosting process. Verify static security headers and authenticated flows. Older frontends may not recognize v4 backups. Never reverse migrations by removing user records; rollback the frontend and seek an administrator-reviewed recovery if needed.
