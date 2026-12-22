# CareerOS Requirements Implementation Tracker

Sources: `docs/product-requirements.md` (Master PRD v1.0) and `docs/course-requirements-extension.md` (Task 005).
Requirement IDs are stable references from the PRD. Do not duplicate the PRD here; this tracker records implementation planning only.

Priority notation from PRD §2: **E0** = essential to first usable release (v0.1); **E1** = essential to full planned product, added after v0.1; **O** = optional enhancement after demonstrated need; **F** = future/conditional.

## Current completion candidate

The [final release guide](final-release.md) records the additional implementation and explicit remaining limits after the earlier tracker assessment below. Hosted owner acceptance is still required; no full-PRD compliance claim is made.

## Functional Requirements (§4–§9)

| Req ID | Title | Release | Priority | Status | Verification |
|---|---|---|---|---|---|
| FR-01 | Private authentication for sole owner; no public signup | v0.1 Foundation | E0 | Partial | AuthGate, suite 001 and simulated login. Hosted Auth settings pending |
| FR-02 | Editable profile, availability, timezone, deadlines, goals, career stage | v0.1 Foundation | E0 | Partial | Profile, goals and capacity. Effective profile history and milestones pending |
| FR-03 | Create, import, preview, validate, update, activate, pause, archive roadmaps | v0.1 Foundation | E0 | Local | Roadmaps, import tests, browser, SQL 003–005 and HTTP races |
| FR-04 | Roadmap → stage → phase → module → topic membership; reusable topic/skill IDs | v0.1 Foundation | E0 | Partial | Version hierarchy, stable topics and objectives. Separate skill entities pending |
| FR-05 | Validate imports; duplicate IDs, missing references, prerequisite cycles | v0.1 Foundation | E0 | Local | Roadmaps, import tests, browser, SQL 003–005 and HTTP races |
| FR-06 | Today and planner: create/edit/schedule/defer/complete/cancel tasks | v0.1 Foundation | E0 | Local | Planner, browser, SQL 006 and 008, shared scheduling checks |
| FR-07 | Topic workspace: objectives, prerequisites, resources, notes, evidence | v0.1 Foundation | E0 | Partial | Learn includes session resources, drafts, objectives and evidence. Practice workspace later |
| FR-08 | Prerequisite links; blocked/eligible status; explicit override | v0.1 Foundation | E0 | Local | Planner, browser, SQL 006 and 008, shared scheduling checks |
| FR-11 | Capture study sessions, notes, evidence with provenance and edit history | v0.1 Foundation | E0 | Local | Learn, Review, SQL 007, duplicate submission races and browser |
| FR-13 | Basic revision scheduler: one next due date, recalculate, consolidate missed | v0.1 Foundation | E0 | Local | Learn, Review, SQL 007, duplicate submission races and browser |
| FR-20 | Set weekly capacity and daily availability; validate against capacity | v0.1 Foundation | E0 | Partial | Capacity and planner, SQL 002 and 006. Commitments use typed tasks |
| FR-40 | Home: today's tasks, due revisions, planned vs actual, next action | v0.1 Foundation | E0 | Local | read_today, SQL 008, dashboard tests and Chromium |
| FR-43 | Export versioned structured records; validated restore | v0.1 Foundation | E0 | Local | SQL 009, file validation and historical HTTP recovery into second database; completion branch adds v2 archive |
| FR-44 | Edit/archive/delete with confirmation; archive not overwrite | v0.1 Foundation | E0 | Partial | Enrollment, goal and catalog archive, task cancellation and corrections. Hard delete deferred |
| FR-09 | Complete lifecycle progression; diagnostic skipping/re-entry | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-10 | Monthly calendar, priority backlog, conflicts, rescheduling | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-12 | Unified practice workspace: coding, mathematics, conceptual | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-14 | Flashcards, active recall, coding, mathematics, mixed exercises | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-15 | Assessments: diagnostics, quizzes, coding/math tests, exams | v0.2 Learning Intelligence | E1 | Partial | Completion branch: Owner-authored exact and rubric questions; diagnostic/exam formats pending; isolated checks, owner acceptance pending |
| FR-16 | Assessment rules: no pre-submission solutions, assisted marking | v0.2 Learning Intelligence | E1 | Partial | Completion branch: Solutions private until a submitted attempt; assistance recorded; rubric evaluated manually; isolated checks, owner acceptance pending |
| FR-17 | Competency tracking L0–L5 with evidence | v0.2 Learning Intelligence | E1 | Partial | Completion branch: L0–L5 append-only self-assessment; evidence constraints; no independent certification; isolated checks, owner acceptance pending |
| FR-18 | Mistake journal: root cause, corrective action, reassessment | v0.2 Learning Intelligence | E1 | Partial | Completion branch: Mistake, cause, action, reassessment date and correction history; isolated checks, owner acceptance pending |
| FR-19 | Weekly and monthly evaluations, cumulative review | v0.2 Learning Intelligence | E1 | Partial | Completion branch: Saved date-bounded reflections, blockers and priorities; cumulative evaluation pending; isolated checks, owner acceptance pending |
| FR-21 | Generate/assist daily/weekly/monthly planning | v0.2 Learning Intelligence | E1 | Partial | Completion branch: Source-derived planning suggestions only; no generated schedule; isolated checks, owner acceptance pending |
| FR-22 | Backlog management: deferred, blocked, cancelled, recovery plan | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-23 | Review analytics and habit tracking from actual records | v0.2 Learning Intelligence | E1 | Partial | Completion branch: Daily logged versus planned minutes; richer habit tracking pending; isolated checks, owner acceptance pending |
| FR-24 | In-app reminders for due reviews, deadlines, follow-ups | v0.2 Learning Intelligence | E1 | Partial | Completion branch: Reassessment and application follow-up dates visible; unified reminder queue pending; isolated checks, owner acceptance pending |
| FR-42 | Source-derived learning, competency and retention analytics | v0.2 Learning Intelligence | E1 | Partial | Completion branch: Actual-minute chart, current plan and open mistakes; advanced retention analytics pending; isolated checks, owner acceptance pending |
| FR-25 | Project workspace: problem, requirements, milestones, architecture | v0.3 Career & Projects | E1 | Partial | Completion branch: Project problem, criteria, milestones and evidence URLs; architecture detail pending; isolated checks, owner acceptance pending |
| FR-26 | Link implementation, tests, deployment, verification, documentation | v0.3 Career & Projects | E1 | Partial | Completion branch: Source and evidence links; typed testing/deployment/documentation artifacts pending; isolated checks, owner acceptance pending |
| FR-27 | Portfolio/resume/LinkedIn preparation with evidence-linked descriptions | v0.3 Career & Projects | E1 | Not Started | Not Verified |
| FR-28 | Application tracker: company, role, JD, skills, status, follow-up | v0.3 Career & Projects | E1 | Partial | Completion branch: Role, employer, JD requirements, stage timeline and follow-ups; isolated checks, owner acceptance pending |
| FR-29 | Interview workspace: aptitude, DSA, Python/SQL, mock interviews | v0.3 Career & Projects | E1 | Partial | Completion branch: Manual interview or practice question, answer, feedback and next action; interactive mocks pending; isolated checks, owner acceptance pending |
| FR-30 | Compare real job requirements against verified skill evidence | v0.3 Career & Projects | E1 | Not Started | Not Verified |
| FR-31 | Opportunity evaluation: responsibilities, mentorship, fraud flags | v0.3 Career & Projects | E1 | Not Started | Not Verified |
| FR-32 | Employment transition, 90-day professional development cycles | v0.3 Career & Projects | E1 | Not Started | Not Verified |
| FR-41 | Extended dashboard: assessments, weaknesses, competencies, projects, career progress | v0.3 Career & Projects | E1 | Not Started | Not Verified |
| FR-33 | Context-aware AI mentor modes (tutor, coach, examiner, etc.) | v0.4 Mentor & Growth | E1 | Not Started | Not Verified |
| FR-34 | AI teaching: what/why, prerequisites, examples, exercises, hints | v0.4 Mentor & Growth | E1 | Not Started | Not Verified |
| FR-35 | AI suggestions as typed validated drafts; approval for material changes | v0.4 Mentor & Growth | E1 | Not Started | Not Verified |
| FR-36 | Non-AI core working under provider failure/quota/error | v0.4 Mentor & Growth | E1 | Not Started | Not Verified |
| FR-37 | Scheduled processing, browser push/Telegram reminders, calendar integration | Later | O | Not Started | Not Verified |
| FR-38 | AI-assisted curriculum import, question generation, JD extraction | Later | O | Not Started | Not Verified |
| FR-39 | Secure online code execution, semantic search/RAG, advanced AI evaluation | Later | F | Not Started | Not Verified |


## Additional Functional Requirements (course extension)

| Req ID | Title | Release | Priority | Status | Verification |
|---|---|---|---|---|---|
| FR-45 | Learning providers | v0.1 Foundation | E0 | Local | Course catalog, versioned enrollments and activities, browser and SQL 008–009 |
| FR-46 | Course and programme catalog | v0.1 Foundation | E0 | Local | Course catalog, versioned enrollments and activities, browser and SQL 008–009 |
| FR-47 | Enrollment lifecycle | v0.1 Foundation | E0 | Local | Course catalog, versioned enrollments and activities, browser and SQL 008–009 |
| FR-48 | Flexible versioned course activities | v0.1 Foundation | E0 | Local | Course catalog, versioned enrollments and activities, browser and SQL 008–009 |
| FR-49 | Basic roadmap mapping | v0.1 Foundation | E0 | Local | Course catalog, versioned enrollments and activities, browser and SQL 008–009 |
| FR-50 | Course scheduling | v0.1 Foundation | E0 | Local | Shared planner and session transaction, progress tests, browser and SQL 008 |
| FR-51 | Course activity completion and evidence | v0.1 Foundation | E0 | Local | Shared planner and session transaction, progress tests, browser and SQL 008 |
| FR-52 | Basic course progress | v0.1 Foundation | E0 | Local | Shared planner and session transaction, progress tests, browser and SQL 008 |
| FR-53 | Learning subscriptions and budget | v0.1 Foundation | E0 | Local | Manual subscription and opportunity forms, expiry tests, SQL 008 and browser |
| FR-54 | Manual resources and opportunities | v0.1 Foundation | E0 | Local | Manual subscription and opportunity forms, expiry tests, SQL 008 and browser |
| FR-55 | Advanced course version management | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-56 | Weighted progress | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-57 | Progress provenance and reconciliation | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-58 | Coverage and knowledge gaps | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-59 | No automatic mastery | v0.1 Foundation | E0 | Local | Completion records do not write competency. UI shows unassessed |
| FR-60 | Course replacement | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-61 | Relevant resource recommendations | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-62 | Resource classification | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-63 | Explainable recommendations | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-64 | Opportunity freshness review | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-65 | Opportunity comparison and verification history | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-66 | Enhanced course planning | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-67 | Adaptive course capacity planning | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-68 | Unfinished course activity recovery | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-69 | Course progress analytics | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-70 | Credential repository | v0.3 Career & Projects | E1 | Not Started | Not Verified |
| FR-71 | Credential issuance and verification | v0.3 Career & Projects | E1 | Not Started | Not Verified |
| FR-72 | Certification examinations | v0.3 Career & Projects | E1 | Not Started | Not Verified |
| FR-73 | Expiry and renewal | v0.3 Career & Projects | E1 | Not Started | Not Verified |
| FR-74 | Course-to-project evidence | v0.3 Career & Projects | E1 | Not Started | Not Verified |
| FR-75 | Credential-to-career mapping | v0.3 Career & Projects | E1 | Not Started | Not Verified |
| FR-76 | Conditional external learning integrations | Later | O | Not Started | Not Verified |

## Non-Functional Requirements (§10.3)

| Req ID | Title | Release | Priority | Status | Verification |
|---|---|---|---|---|---|
| NFR-01 | Security: owner-only access, RLS, least privilege, no public registration | v0.1 Foundation | — | Partial | RLS, pgTAP, HTTP authorization, concurrency, lost response and browser checks |
| NFR-02 | Privacy: minimize stored personal data, no secrets in logs/AI | v0.1 Foundation | — | Partial | RLS, pgTAP, HTTP authorization, concurrency, lost response and browser checks |
| NFR-03 | Reliability: committed records not lost, failed writes reported | v0.1 Foundation | — | Partial | RLS, pgTAP, HTTP authorization, concurrency, lost response and browser checks |
| NFR-04 | Performance: Today usable within 3s, local feedback within 300ms | v0.1 Foundation | — | Partial | Local large graph and warm Today timing. Target hardware and network pending |
| NFR-05 | Responsive/accessibility: 360px to desktop, WCAG 2.2 AA | v0.1 Foundation | — | Partial | 360px and 1280px Chromium, axe subset and keyboard smoke. Manual AA review pending |
| NFR-06 | Maintainability: feature modules, type safety, no duplicate truth | v0.1 Foundation | — | Partial | Strict TS, lint, build, domain modules and migrations |
| NFR-07 | Cost control: target ₹0 recurring, usage guards, no silent paid | v0.1 Foundation | — | Partial | No paid integration, hosting limits unchecked |
| NFR-08 | Backup/recovery: weekly independent exports, documented restore | v0.1 Foundation | — | Partial | Signed export, gated restore and private RLS tests. Operational escrow pending |
| NFR-09 | Observability: actionable errors, job-run states, manual retry | v0.1 Foundation | — | Partial | RLS, pgTAP, HTTP authorization, concurrency, lost response and browser checks |
| NFR-10 | Product quality: real data, explicit states, no fictional metrics | v0.1 Foundation | — | Partial | RLS, pgTAP, HTTP authorization, concurrency, lost response and browser checks |

## Additional Non-Functional Requirements (course extension)

| Req ID | Title | Release | Priority | Status | Verification |
|---|---|---|---|---|---|
| NFR-11 | Private learning and credential data | v0.1 Foundation | — | Partial | Signed export, gated restore and private RLS tests. Operational escrow pending |
| NFR-12 | No external platform passwords | v0.1 Foundation | — | Partial | No external platform credential fields or provider integration |

## Status basis

Local means the v0.1 workflow exists with local evidence. Partial identifies remaining requirement scope or broader validation. Neither status implies release acceptance. The browser uses simulated Auth and real local PostgREST. See [development progress](development-progress.md) for checks and limits. All 76 functional and 12 non-functional requirements retain their original priorities and releases. Later releases remain in the backlog.
