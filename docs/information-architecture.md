# CareerOS — Information Architecture

Task 005 working specification reconstructed from the reviewed plans. Read [Master PRD](product-requirements.md) and [course extension](course-requirements-extension.md) together. All original requirements and workflows are retained. Routes are design proposals, not implemented pages. Visual tokens, physical schema and detailed algorithm choices remain pending.

## 1. Sitemap and release boundaries

| Workspace | Purpose and views | Release |
|---|---|---|
| Today | Next action, daily plan, continue learning, due reviews, deadlines, available capacity and actual activity | v0.1; richer views later |
| Plan | Goals, roadmap library/detail/import/versions, daily and weekly planner, availability; monthly/backlog/recovery later | v0.1; advanced v0.2 |
| Learn | Topics, notes, resources, evidence, My Courses, course details, manual opportunity records, subscriptions; richer Discover and coverage later; credentials in v0.3 | v0.1–v0.3 |
| Review | Basic revision queue and attempt; flashcards, assessments, mistakes, competency and retention later | v0.1–v0.2 |
| Build | Projects, milestones, architecture, tests, deployment, portfolio | v0.3 |
| Career | Target roles, real job requirements, applications, interviews, credential relevance, professional cycles | v0.3; mentor-assisted growth v0.4 |
| Insights | Weekly/monthly review, study and retention analytics | v0.2 |
| Mentor | Tutor, coach, examiner, strategist, approvals | v0.4 |
| Settings | Account, recovery, profile, timezone, availability, privacy, backup/restore; link to the same subscription records; AI controls when enabled | v0.1+ |

MVP navigation: Today, Plan, Learn, Review, Settings. Hide unfinished workspaces and advanced tabs rather than dead-end controls. Learning Hub is under Learn, not a competing top-level workspace. Course detail is contextual, not a permanent sidebar item. Credentials are maintained in Learn and referenced from Career; subscriptions are maintained in Learn and linked from Settings. No duplicate records or independent metrics.

## 2. MVP routes and requirement-to-screen traceability

| Route (proposed) | Page / interaction | Requirements |
|---|---|---|
| /sign-in | Private sign-in, session expiry and retry; no public registration | FR-01 |
| /account/recovery | Documented owner recovery flow using supported authentication mechanism | FR-01 |
| /onboarding | Setup profile, timezone, capacity, goals; roadmap import/preview or create; initial plan | FR-02–06, FR-20 |
| /today | Next eligible activity, plan, revision, session and deadline links | FR-06, FR-08, FR-11, FR-13, FR-20, FR-40, FR-50–52 |
| /plan | Daily/weekly planner, capacity and deadline validation; create/edit/schedule/defer/complete/cancel task dialogs; explicit prerequisite override reason | FR-06, FR-08, FR-20, FR-50 |
| /plan/goals | Goals, milestones, academic/interview deadlines and effective dates | FR-02 |
| /plan/roadmaps | Library, create/import, activate/pause/complete/archive | FR-03, FR-44 |
| /plan/roadmaps/import | Structured input, required field/duplicate/reference/cycle validation, preview and confirm; no partial writes | FR-03, FR-05 |
| /plan/roadmaps/:roadmapId | Versions, stage/phase/module/topic navigation and shared-topic mapping | FR-03–05, FR-08 |
| /learn/topics | Browse reusable topics, filter active roadmap, eligible/blocked states | FR-04, FR-07, FR-08 |
| /learn/topics/:topicId | Objectives, prerequisites, links, notes/drafts, sessions, evidence and revision; log/edit dialog | FR-07, FR-08, FR-11, FR-13, FR-59 |
| /learn/courses | My Courses: programmes, course catalog, enroll/pause/archive, manual progress, upcoming deadlines | FR-45–48, FR-52, FR-59 |
| /learn/courses/:courseId | Versioned activity hierarchy, enrollment, required/optional activity completion, map to topics, schedule and log session; source-labelled progress | FR-46–52, FR-59, FR-11, FR-13, FR-20 |
| /learn/resources | Provider/resource catalog and manual opportunity records; cost/access and verification fields, filter expired/unavailable | FR-45, FR-46, FR-54 |
| /learn/subscriptions | Provider plan, dates, renewal, costs, financial aid, verified or unknown coverage | FR-53 |
| /review | Due queue and review-attempt dialog; one next date, rating and manual override with reason | FR-13 |
| /settings | Profile, timezone, availability, preferences, privacy, sign-out; link to subscriptions | FR-01, FR-02, FR-20, FR-53 |
| /settings/backup | Export, restore validation/preview and explicit confirmation; recovery errors | FR-43 |
| Shared dialogs across pages | Edit/archive/delete with confirmation, dependency and history checks; evidence corrections | FR-44, FR-11 |

Protected routes require the authorized owner's valid session; unauthenticated access returns to sign-in and expired sessions must not claim saves. Root routes to Today or onboarding as appropriate. Route names can be refined without changing requirements. Every original E0 (FR-01–08, 11, 13, 20, 40, 43, 44) and new E0 (FR-45–54, 59) is covered above. NFR-01/02/11/12 apply to all private reads/writes, attachments, logs and exports; NFR-03 to persistence, retries and imports; NFR-04 to Today and local feedback; NFR-05 to every core interaction; NFR-06 to shared models and feature boundaries; NFR-07 to infrastructure and integrations; NFR-08 to backup; NFR-09 to errors and retry; NFR-10 to all displayed data and states. Verification targets remain as specified in the PRD, not tested yet.

### Later routes (not exposed until implemented)

| Release | Proposed views |
|---|---|
| v0.2 | /review/assessments, /review/mistakes, /review/competency, /insights, /plan/month, /learn/discover, course coverage/version comparison |
| v0.3 | /build/projects, /career/applications, /career/interviews, /career/roles, /learn/credentials, /learn/credentials/:id |
| v0.4 | /mentor; supported AI-assisted discovery and subscription optimization only after conditional gates |

## 3. User journeys

Original W01–W11 remain authoritative in PRD section 3.2. This screen-oriented summary preserves their intent. New workflow IDs W12–W18 extend the journeys, not replace them.

| Workflow | Entry, inputs and actions | Result and failure/recovery |
|---|---|---|
| W01 Onboarding (v0.1) | Sign in; owner profile, timezone, capacity; preview/import or create roadmap; activate and make plan | Profile, version and plan persist; invalid input shows errors, no partial import |
| W02 Daily learning (v0.1) | Today → eligible task/topic or course activity → learn/practice → notes, actual time and evidence → complete | Session/evidence and completion recorded, next review offered; interrupted activity saved/deferred, no automatic mastery |
| W03 Revision (v0.1) | Review → due topic → attempt, rating, hints/gap → save | One next review date; overdue items consolidate, errors retry safely |
| W04 Assessment (v0.2) | Review → select assessment → attempt before solutions → submit → score/feedback and reassessment | Versioned attempt, gaps and evidence; revealed hint marks assisted, drafts retained |
| W05 Weekly adjustment (manual v0.1, enhanced v0.2) | Plan/Insights → compare plan/actual → blockers, deadlines and capacity → approve corrections | Feasible revised plan with history; impossible deadlines surface |
| W06 Roadmap change (v0.1) | Plan → import/create version → validate and map shared topics → activate/pause | Prior sessions, mappings and evidence retained; cycles and unmatched references handled before applying |
| W07 Project lifecycle (v0.3) | Build → problem/criteria → milestones → implement/test/deploy/verify → portfolio | Evidence linked, failure retained; never claim unverified deployment |
| W08 Employment (v0.3) | Career → record real JD/source → compare skills/evidence → track application and feedback | Application and follow-up history; unknown data labelled; no automated submission |
| W09 AI assistance (v0.4) | Mentor → choose mode/context → inspect validated suggestion → approve/reject | Decision recorded; quota/error leaves manual workflow usable |
| W10 Transition to work (v0.3–v0.4) | Career/Settings → update stage and capacity → professional cycle → revise plan | Student history retained; no unauthorized workplace data |
| W11 Backup/recovery (v0.1) | Settings → export versioned data → validate restore → preview/reconcile → confirm | Records and references restored; corrupt input rejected without writes |
| W12 Course selection (manual v0.1, recommendations v0.2) | Learn/Resources → enter objective, provider/source and access facts → compare when available → save | Course/resource with verification status; no suitable choice leaves requirement open |
| W13 Enrollment/mapping (v0.1) | My Courses → select/create programme/course → set dates/status → map activities to objectives → schedule | Enrollment, version/mappings and existing tasks persist; invalid mapping/capacity conflict flagged |
| W14 Course activity (v0.1) | Today or course detail → select lesson → log session/notes/evidence → mark completion | Completion and one elapsed-time record; progress derived or labelled manual, revision linked; retry no duplicate |
| W15 Course replacement (v0.2) | Course detail → compare version/alternative → preview mappings → pause/archive old and enroll new | Historic evidence retained; unresolved mapping needs manual review |
| W16 Credential recording (v0.3) | Learn/Credentials → issuer, type, issue date, ID/link, expiry and evidence → save | Issuance and verification separate; unknown/invalid link remains unverified, no premature earned status |
| W17 Subscriptions (v0.1) | Learn/Subscriptions → provider, plan, dates, cost, coverage and verification → save | Private subscription record; unknown costs/coverage labelled, no implied enrollment |
| W18 Opportunities (manual v0.1, richer v0.2+) | Learn/Resources → official source, eligibility, cost/access, deadline, verification → save/recheck | Opportunity with freshness state; expired/unavailable excluded from active opportunities; no fabricated facts |

## 4. Today: content hierarchy

1. Date and concise next recommended eligible action, with reason and estimated duration. Continue last course or topic when appropriate; no competing duplicate primary action.
2. Today's planned tasks ordered by actual deadlines, prerequisites and capacity; course and non-course activities share one list. Show blocked/deferred status and explicit alternatives.
3. Due revision and upcoming assignment/deadline summary; link to the owning page instead of copying records.
4. Available capacity and planned vs actual minutes; derive actual from unique StudySession records. Show no fictitious progress or charts without data.
5. Recent learning evidence and quick log action. Empty state starts setup/import/plan, not sample metrics.

## 5. Responsive and interaction principles

Desktop: stable sidebar, contextual Learn subnavigation and focused content. Tablet: collapsible sidebar with labelled controls. Mobile: Today, Plan, Learn, Review and Settings via bottom navigation or compact menu; no hidden unfinished features. Test from 360px width and keyboard navigation. Course details are a page; enrollment, topic mapping, study session, task edit, review and confirmation are dialogs/drawers where appropriate; import preview and backup restore need dedicated space. Dialogs restore focus, expose errors and support cancellation. Forms distinguish loading, empty, validation errors, network/save failure, success and unauthorized/session expiry. Preserve unsaved drafts when feasible; never show an unsuccessful write as saved. Visual direction (editorial minimal / Linear-inspired) remains a proposal; Task 006 determines wireframes before tokens.

## 6. Conceptual data relationships

Provider → Programme/Course → CourseVersion → flexible LearningActivity. Programme may contain courses; a course may be standalone. Enrollment pins the relevant version and holds personal status/dates; ActivityCompletion records enrollment/activity history. Many-to-many TopicMapping links course/activity to stable topic/objective IDs with version context. Task links scheduled activities; StudySession is sole elapsed-time source; evidence, notes, revision, assessments and competency reuse the original models. Calculated progress is derived; manual reports are labelled, dated and preserved. Subscription holds private coverage/cost facts; Opportunity holds verification/eligibility/deadline; Credential stores actual issuance, verification and renewal. Course completion, coverage, ability and credentials remain separate. See extension for exact ownership, acceptance criteria and security rules. Physical tables, RLS policies, migrations and indexes remain Task 008 work.

## 7. Wireframe priorities and outstanding decisions

Task 006: Today; daily/weekly planner; roadmap library/import preview/detail; topic workspace; My Courses/course detail; enrollment/mapping/session dialogs; revision; manual resources/opportunities; subscriptions; sign-in/onboarding; backup/restore; desktop/mobile and empty/error states. Later pages can remain conceptual, not clickable placeholders. Preserve approved single-user/public-code/private-data and zero-cost goals. Freeze scope for MVP implementation. Outstanding decisions include release numbering confirmation, active roadmap policy, exact import schema and canonical mapping, scheduling weights and revision intervals (including post-day-90), rubrics and retention rules, performance targets, external/AI provider feasibility and quota, reminders and restore scope, visual tokens and physical schema. Do not treat unresolved decisions as approved.

Acceptance cases AC-30–63 are defined in the [course extension](course-requirements-extension.md); AC-01–29 remain in the Master PRD. Tracker status stays Not Started / Not Verified until implementation evidence exists.
