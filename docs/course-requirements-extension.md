# CareerOS — Course and Certification Requirements Extension

Approved Task 005 scope, reconstructed from the reviewed plan and corrected draft. Companion to [Master PRD v1.0](product-requirements.md). Original FR-01–44 and NFR-01–10 remain unchanged. The extension introduces 32 functional and two non-functional requirements. E0 = first usable release; E1 = later essential; O = optional. No feature is implemented merely by documenting it.

## Scope and release boundaries

CareerOS is a personal-first, single-user workspace with public source and private records. The Learning Hub lives under Learn and reuses roadmap, planning, learning, revision, evidence and career services. v0.1 provides manual course/programme management, basic versioned activities, mapping, planner, sessions, progress, basic subscriptions and manual opportunities. v0.2 adds deeper learning intelligence. v0.3 adds credentials, examinations and career/project connections. v0.4 conditional AI capabilities are specified below; no live monitoring is promised. The IBM Data Science Professional Certificate is an editable example only; validate actual syllabus, duration, fees and access before real enrollment. Zero-cost infrastructure is separate from optional learning expenses.

## Additional functional requirements

| ID | Priority | Release | Requirement | Depends on |
|---|---|---|---|---|
| FR-45 | E0 | v0.1 Foundation | Create, edit and archive configurable providers and resource types. Support external platforms, university resources, documentation, books, workshops, bootcamps, offline training and custom resources; do not hardcode providers. | None |
| FR-46 | E0 | v0.1 Foundation | Create, edit and archive courses and programmes with provider, institution, instructor, URL, description, category, difficulty, prerequisites, duration, outcomes, certificate availability and cost/access facts. Support standalone courses and programmes with multiple courses; preserve historical references. Enrollment owns personal status and dates. | FR-45 |
| FR-47 | E0 | v0.1 Foundation | Record considering, planned, enrolled, in progress, paused, completed and dropped statuses; enrollment dates, planned start, deadline, completion, priority and personal notes. Revision state is separate. | FR-46 |
| FR-48 | E0 | v0.1 Foundation | Manually define optional modules, lessons, readings, videos, quizzes, labs, assignments, projects and assessments in a flexible hierarchy. Version content from v0.1; completed activity references remain attached to the historical version. | FR-46 |
| FR-49 | E0 | v0.1 Foundation | Map courses and activities many-to-many to stable reusable topic and objective IDs, retaining course and roadmap version context. | FR-04, FR-46, FR-48 |
| FR-50 | E0 | v0.1 Foundation | Schedule course lessons, assignments, labs and exam preparation using existing Task records and FR-08/FR-20 constraints. Planned minutes count within the same capacity. | FR-06, FR-08, FR-20, FR-48 |
| FR-51 | E0 | v0.1 Foundation | Record one authoritative ActivityCompletion per applicable enrollment/activity attempt or completion event; link existing Task and StudySession, notes and evidence. Complete scheduled tasks consistently; never infer completion solely from elapsed time. Offer basic topic revision under FR-13 without duplicating review items. | FR-06, FR-11, FR-13, FR-48, FR-49 |
| FR-52 | E0 | v0.1 Foundation | Display completed required activities divided by known required activities, or explicitly labelled manual reported progress if structure is incomplete. Unknown denominators remain unknown; retain source/date. | FR-48, FR-51 |
| FR-53 | E0 | v0.1 Foundation | Record provider, plan, start/end/renewal dates, costs/currency, financial aid, access period, included courses, extra fees and coverage verification. Unknown values allowed; do not assume eligibility. Use configurable workload recommendations. | FR-45, FR-46 |
| FR-54 | E0 | v0.1 Foundation | Record course/resource or learning opportunity, official source, provider, eligibility, relevance, costs/access, deadline and last verification date/state (verified, unverified, outdated, unavailable). Distinguish free learning, free certificate, free exam, subscription coverage and additional fees; unknown is valid. Support courses, vouchers, training, financial aid and syllabus/exam updates. Expired or unavailable items are not currently available. | FR-45, FR-46 |
| FR-55 | E1 | v0.2 Learning Intelligence | Compare course versions and preview changed objectives, activity mappings and content overlap; preserve historical completions and evidence. Basic version preservation is already required by FR-48. | FR-48, FR-49 |
| FR-56 | E1 | v0.2 Learning Intelligence | Calculate progress from actual required ActivityCompletion records with documented, versioned weights; optional activities are separate. | FR-52 |
| FR-57 | E1 | v0.2 Learning Intelligence | Show manual and calculated progress histories, source, date and reconciliation of discrepancies; FR-52 requires source labels already in v0.1. | FR-52, FR-56 |
| FR-58 | E1 | v0.2 Learning Intelligence | Analyse mapped objectives, full/partial/uncovered content, prerequisites, remaining gaps, practical requirements, target competency and overlaps. Independent verification is a separate state from content coverage. | FR-49, FR-17 |
| FR-59 | E0 | v0.1 Foundation | Course completion, external quiz scores or credential issuance must never automatically promote verified competency. Where competency features are not yet implemented, show unassessed/unknown; later promotions follow FR-17 evidence rules. | FR-11; FR-17 when available |
| FR-60 | E1 | v0.2 Learning Intelligence | Compare alternatives, archive or pause superseded enrollment, map replacement activities and retain historical learning, completions and evidence; no destructive overwrite. | FR-47, FR-49, FR-55, FR-58 |
| FR-61 | E1 | v0.2 Learning Intelligence | Evaluate roadmap relevance, current knowledge and gaps, prerequisites, difficulty, depth, practical work, credibility, duration, capacity, cost/access, subscription eligibility, overlap, projects, industry relevance and return on learning investment. Use real job requirement evidence when available (FR-30); avoid invented demand. | FR-49, FR-53, FR-58; FR-30 when available |
| FR-62 | E1 | v0.2 Learning Intelligence | Classify primary, supplementary, optional, future or redundant resources; keep recommended active workload configurable (one primary programme and one supplementary course as starting guidance, not a hard limit). | FR-61, FR-20 |
| FR-63 | E1 | v0.2 Learning Intelligence | Return at most three suitable alternatives per learning need, with rationale, trade-offs and official sources where available; no arbitrary scores or fabricated current facts. | FR-54, FR-61 |
| FR-64 | E1 | v0.2 Learning Intelligence | Filter and review verified, unverified, outdated, unavailable and expired opportunities; support re-verification and retain verification history. Basic states and expiry safeguards apply from FR-54. | FR-54 |
| FR-65 | E1 | v0.2 Learning Intelligence | Compare opportunity access conditions, certificate/exam costs, eligibility, deadlines and relevance; retain source/date and history. Unknown eligibility and dates remain unknown. | FR-54, FR-64 |
| FR-66 | E1 | v0.2 Learning Intelligence | Extend basic course-linked tasks to monthly views, backlog, deadlines and plan revision workflows; reuse the existing planner rather than a separate course calendar. | FR-10, FR-21, FR-50 |
| FR-67 | E1 | v0.2 Learning Intelligence | Use existing capacity/dependency validation to propose realistic course schedules and show conflicts. Basic capacity validation applies from FR-50 and FR-20. | FR-20, FR-21, FR-50 |
| FR-68 | E1 | v0.2 Learning Intelligence | Reschedule unfinished course activities using the existing backlog and recovery rules, respecting deadlines and preserving actual sessions and original plan history. | FR-22, FR-50, FR-67 |
| FR-69 | E1 | v0.2 Learning Intelligence | Keep content consumption, required activity completion, independently verified knowledge, practical application ability and credential achievement separate. Derive planned/actual time, remaining effort, consistency, delayed work and assessment history from real records. Advanced forecasts are optional and must show uncertainty. | FR-52, FR-56, FR-57, FR-17; FR-70 when available |
| FR-70 | E1 | v0.3 Career & Projects | Store credential name/type, issuer, associated course/programme, completion/issue dates, credential ID and verification URL, private attachment, expiry/renewal, skills, relevance, verification and resume/LinkedIn inclusion. Distinguish course completion, professional learning certificates and exam-based certification. | FR-46, NFR-11 |
| FR-71 | E1 | v0.3 Career & Projects | Mark earned only after actual issuance; distinguish owner-reported issuance from independently verified issuer evidence. Do not claim an invalid or unavailable verification link is verified. | FR-70 |
| FR-72 | E1 | v0.3 Career & Projects | Track exam prerequisites, preparation tasks, registration/date, exam fees and outcome separately from course completion and credential issuance. | FR-50, FR-70 |
| FR-73 | E1 | v0.3 Career & Projects | Track credential expiry, non-expiring/unknown cases, renewal requirements and relevant in-app reminders using existing deadline mechanisms. | FR-24, FR-70 |
| FR-74 | E1 | v0.3 Career & Projects | Link course objectives to practical project tasks, test/deploy evidence and portfolio descriptions. Distinguish guided assignments/capstones from independently developed work. | FR-25, FR-26, FR-27, FR-49 |
| FR-75 | E1 | v0.3 Career & Projects | Link credentials and courses to target roles, actual job requirements, verified skills, remaining gaps, interview preparation and resume relevance. Do not postpone applications solely for certificate completion. | FR-27, FR-28, FR-29, FR-30, FR-70 |
| FR-76 | O | Later | Optional automated opportunity monitoring and external platform synchronization only after provider authorization/capability, security, cost and owner approval. Manual fallback, provenance, verified freshness, idempotent updates and honest failure states required. No external passwords collected. | FR-54, FR-64, FR-65, NFR-12 |

## Additional non-functional requirements

| ID | Release | Requirement |
|---|---|---|
| NFR-11 | v0.1 Foundation | Owner-only access to personal enrollments, subscriptions, credentials, attachments and learning records; no private records in public GitHub; protect exports and attachments. |
| NFR-12 | v0.1 Foundation | Do not collect or store external learning-platform passwords. Any future provider authentication requires separate approval and supported secure authorization; never put tokens in source, browser logs or public data. |

## Data ownership and safeguards

| Record | Authoritative responsibility |
|---|---|
| Provider / resource catalog | Provider and reusable resource metadata; no personal progress. |
| Programme / Course | Metadata and programme-to-course membership; standalone courses supported. |
| CourseVersion / LearningActivity | Immutable historical content references; optional hierarchical parent and order; required/optional activities. |
| Enrollment | User-specific course/programme status and dates, pinned version and deadline; no independent actual-hours total. |
| ActivityCompletion | Completion history for enrollment and versioned activity; link tasks, sessions and evidence; prevent accidental duplicates. |
| Task | Existing scheduled activity and planned duration; completion of a task is not automatically mastery. |
| StudySession | Sole source of actual elapsed time; one session may link multiple objectives without multiplying minutes. |
| Progress report / derived view | Explicitly labelled manual report or calculation from completions; retain provenance and history; no competing mutable totals. |
| TopicMapping | Stable topic/objective IDs and roadmap/course version context; many-to-many; coverage separate from competency. |
| Existing review / assessment / skill / evidence | Review schedule, attempts and verified competency; no second engine. |
| Subscription / Opportunity | Private access, price, deadlines, eligibility and verification facts; unknown values allowed. |
| Credential | Issuance and verification history, private attachments, expiry, renewal and skill links. |

Use existing task, note, assessment, revision and evidence models. Completion writes that affect linked tasks must be consistent/idempotent. A single session may cover multiple topics without duplicating time. Keep a manageable, configurable number of active courses (one primary programme plus one supplementary course as guidance), governed by the same capacity. History survives content edits and course replacement. Physical schema, indexes and security policies are Task 008 decisions, not fixed here.

## Conditional future capabilities (not part of the 88 tracked baseline requirements)

| Capability | Release / gate | Required verification if separately enabled |
|---|---|---|
| AI-assisted course discovery | v0.4 proposal; FR-33–36 and FR-61–65 provide dependencies, but external discovery requires supported source access, cost/security review and owner approval. | Recommendations carry real official source, access/cost/deadline verification state; stale/unknown facts labelled; quota failure preserves manual workflow; no material plan change without approval. |
| Subscription optimization | v0.4 proposal; builds on FR-53 and FR-61; feasibility and owner approval required. | Compare known access/cost/time against relevant learning needs; unknown coverage stays unknown; never enroll or purchase automatically. |
| Scheduled opportunity monitoring / provider sync | Later, FR-76; opt-in, supported authorization, security and cost gate. | Test duplicate prevention, last-check dates, failures, disabled integration and manual fallback. |
| Advanced forecasting and subscription analytics | Later optional; separate scope approval. | Forecast from actual activity records, show assumptions and uncertainty; never invent measured progress. |

These conditional capabilities are preserved as explicit backlog/gate items rather than claimed as existing FR-38 functionality. No external integration or provider access has been verified in this task.

## Acceptance criteria

Each criterion is a future verification case, not a passed test. All requirements are initially Not Started / Not Verified. Existing PRD acceptance criteria remain unchanged.

| Criterion | Requirement | Observable test |
|---|---|---|
| AC-30 | FR-45 | Add a custom provider and archive it; linked historic courses remain accessible. |
| AC-31 | FR-46 | Create a standalone course and a programme with two courses; edit metadata without changing enrollment status or past evidence. |
| AC-32 | FR-47 | Change enrollment status, dates and deadline; reload and confirm status persists and review state is unchanged. |
| AC-33 | FR-48 | Complete a lesson, revise the course structure and verify the old completion still references its original activity/version. |
| AC-34 | FR-49 | Map one lesson to two topics and two courses to one topic; both mappings persist without duplicating learning records. |
| AC-35 | FR-50 | Schedule a 45-minute lesson; planner totals increase by 45 minutes once, and an over-capacity or blocked task is flagged. |
| AC-36 | FR-51 | Complete a mapped lesson with a 30-minute session; exactly one elapsed-time record and one eligible next review per topic/objective are retained; retry does not duplicate completion. |
| AC-37 | FR-52 | Complete 2 of 4 required activities and show 50% calculated; a separate manual 60% report is labelled and never silently replaces calculated data. |
| AC-38 | FR-53 | Record a subscription with unknown course coverage; display it as unverified and show a known renewal date without assuming access. |
| AC-39 | FR-54 | Save a free-to-learn course with paid certificate and unknown deadline; display distinctions and uncertainty. Past-deadline opportunities are not shown as available. |
| AC-40 | FR-55 | Compare two versions and accept a mapping change; earlier completion and evidence remain unchanged. |
| AC-41 | FR-56 | With required activities weighted 1 and 3, completing the first shows 25%; optional activity completion does not inflate required progress. |
| AC-42 | FR-57 | Enter a manual report differing from calculated progress; display both with dates and preserve prior reports when reconciling. |
| AC-43 | FR-58 | A fully covered but unassessed topic shows full coverage and unassessed ability separately; overlapping content is identifiable. |
| AC-44 | FR-59 | Complete a course and record a quiz result; no verified level is created or promoted without qualifying independent evidence. |
| AC-45 | FR-60 | Replace a partly completed course; prior sessions, evidence, versions and completion history remain retrievable. |
| AC-46 | FR-61 | For a known SQL gap, rank eligible relevant options ahead of unrelated courses; explain cost, capacity and prerequisite constraints and unknowns. |
| AC-47 | FR-62 | Classify overlapping resources as redundant; adding a supplementary course does not bypass available capacity. |
| AC-48 | FR-63 | When four suitable resources exist, show no more than three with reasons and source/verification status. |
| AC-49 | FR-64 | Recheck an outdated item, retain its prior check and show its new state; expired item stays out of available results. |
| AC-50 | FR-65 | Compare two opportunities with different access costs; unknown certificate fee remains unknown and verification history is visible. |
| AC-51 | FR-66 | A changed course deadline appears in weekly/monthly views from the same task record. |
| AC-52 | FR-67 | A reduced weekly capacity generates an inspectable conflict or feasible plan; no silent overload. |
| AC-53 | FR-68 | Defer a missed lesson; actual time remains unchanged, original plan is retained and a feasible new date is shown. |
| AC-54 | FR-69 | Course completion can be 100% while competency is unassessed and no credential exists; total elapsed time equals unique sessions. |
| AC-55 | FR-70 | Save two different credential types and a private attachment; distinguish them and retain their links after a course is archived. |
| AC-56 | FR-71 | A pending certificate is not earned; record actual issuance and a verification state separately; invalid link remains unverified. |
| AC-57 | FR-72 | Record a paid exam following a free course; preparation counts within planner capacity and passing the exam does not fabricate issuance. |
| AC-58 | FR-73 | Show a due renewal for a credential with a known expiry; a non-expiring credential has no invented deadline. |
| AC-59 | FR-74 | Link a guided lab and independent project to the same skill; portfolio labels distinguish provenance and do not misrepresent guided work. |
| AC-60 | FR-75 | Compare a real recorded job requirement against a credential and skill evidence; show remaining gap rather than inferring qualification from certificate alone. |
| AC-61 | FR-76 | If enabled after approval, repeated sync does not duplicate records; failure preserves manual data and last verification date; disabled integration makes no external calls. |
| AC-62 | NFR-11 | Anonymous and unauthorized requests cannot read or modify private learning data/attachments; repository contains no personal seed data; authorized export/restore preserves records. |
| AC-63 | NFR-12 | Manual workflows never request platform passwords; inspect forms, storage and logs for secret leakage; conditional integration security tested before enabling. |

### Cross-cutting integration tests

- Export and validated restore (FR-43, NFR-08): round-trip a representative course version, enrollment, mapping, completion, session, subscription, opportunity and, when implemented, credential; verify links and totals; reject invalid input before writes.
- Scheduling (FR-06, FR-08, FR-20): course and independent study share capacity; linked tasks do not duplicate time, blocked prerequisites require an explicit reason to override.
- Security (NFR-01, NFR-02, NFR-11, NFR-12): owner-only reads/writes, no public signup, no private attachments or external passwords in public source, exports or inappropriate logs.
- Accessibility and quality (NFR-05, NFR-10): core forms and learning views support keyboard, 360px width and honest loading/empty/error/success states; no invented metrics.

See [information architecture](information-architecture.md) for screens, routes and workflows and [tracker](requirements-tracker.md) for implementation status.
