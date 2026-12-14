# CareerOS

## Master Product Requirements Document

**Universal Adaptive Learning & Career Management System**  
Version 1.0 · 14 December 2026 · Phase 0 · Proposed baseline  
Product owner / sole user: the user · Distribution: public-safe specification; application data private

**Task 005 extension.** See [course requirements extension](course-requirements-extension.md) and [information architecture](information-architecture.md). Original requirements remain unchanged. The approved publication decision supersedes earlier private-repository guidance; user data remains private.

**Purpose.** Establish a single source of truth for the product before design or implementation. This document consolidates the original 20-section planner [S1], the 12-section system upgrade [S2] and subsequent product decisions [S3]. It is not an implementation report. No code, hosting, persistent storage, scheduling or notifications have been implemented or verified by this PRD.

**Reading guide.** Sections 1–4 define the product and release boundaries; 5–9 specify behavior; 10–13 address design, data, delivery and validation; Appendices A–D preserve curriculum, source traceability and required outputs. Requirement IDs are stable references for future designs, issues and tests.

## 1. Product definition

### 1.1 Problem and opportunity

The user needs to progress from foundational technical ability to employment and then advanced professional expertise while balancing academic work, placements, projects and limited study time. A static roadmap cannot reliably handle missed sessions, changing goals, forgotten concepts or uncertain competency. Disconnected trackers produce duplicate data and administrative overhead. A chatbot alone does not provide reliable durable records, validated scheduling or repeatable assessments.

CareerOS is a private daily workspace that links goals, curricula, learning activities, assessments, mistakes, revision, projects and employment evidence. It distinguishes what was planned, what was actually done and what ability was demonstrated. Its core workflows remain available when AI is unavailable.

### 1.2 Primary user and constraints

| Attribute | Baseline from the user's requirements |
|---|---|
| Education | Final-year Computer Science and Engineering student; expected graduation 2027 |
| Starting ability | Foundational technical ability; specific skill areas identified in the curriculum |
| Other development needs | Communication and technical confidence; assess actual ability rather than infer mastery from exposure |
| Learning capacity | Configurable weekly study capacity (proposed example defaults: 12–15 hours/week before employment; 5–7 hours/week after employment when sustainable) |
| Hardware and budget | Consumer-grade laptop; free/open-source preferred; target ₹0 recurring service cost |
| Immediate objective | Industry entry as a fresher/intern/trainee; continuous professional growth |
| Direction | Data Analytics / Data Science / ML, progressing toward Applied AI and AI Engineering |
| Strategy | Enter industry, gain experience, earn and continuously upgrade while employed |

The profile is editable and versioned where relevant. Starting skill descriptions are self-reported, not verified levels. No demographics beyond the supplied planning requirements are necessary. The application is not designed for public registration, teams, instructors or paying customers.

### 1.3 Vision and principles

Learn → Practise → Build → Test → Deploy → Apply → Work → Earn → Upgrade. Support a T-shaped professional: depth in analytics, statistics, data science and ML; breadth in software/data engineering, quality, testing, databases, APIs, architecture and deployment. JavaScript, TypeScript, HTML/CSS and Bash are complementary literacy, not a separate full-stack track. Forward Deployed Engineering is optional integrated exposure, not a separate compulsory career target.

The mentor should be practical, analytical and willing to challenge assumptions. Judge choices by industry relevance, current employment opportunities, long-term potential, difficulty, available time, practical value, return on learning investment and transferability. Protect sleep and academic work; do not respond to missed sessions by simply increasing workload. Prioritize durable skills over hype, and employment preparation over optional technology coverage. No generic motivational filler or fabricated outcomes.

### 1.4 Goals, non-goals and success measures

| Goal | Observable success measure |
|---|---|

| Reduce administrative effort | Daily priorities visible without traversing multiple pages; proposed usability target: start the next activity within 3 interactions from Home |
| Build independent ability | Core skill promotions cite qualifying evidence; track independent attempts, not tutorial completion alone |
| Retain knowledge | Due reviews, completed reviews, retention outcomes and recurring gaps remain visible |
| Maintain realistic plans | Scheduled minutes do not exceed configured capacity; conflicts and deferrals are explicit |
| Support industry entry | Application and interview progress; relevant job gaps; two intended substantial portfolio projects (not guarantees) |
| Preserve long-term history | Roadmap changes, reassessments and employment transitions do not erase records |
| Maintain sustainable operation | No paid dependency without approval; functioning non-AI core; verified backup and restore |

Proposed operational targets are hypotheses to validate with the sole user. Job offers, graduation, mastery and income are outcomes influenced by external factors, not guaranteed product metrics. Non-goals: social network, marketplace, LMS for other students, paid subscriptions, automatic job applications, broad web scraping, autonomous career decisions, full IDE, general-purpose productivity suite, separate native mobile apps or commercial-grade multi-tenant infrastructure.

## 2. Scope, priorities and release strategy

Priority notation: **E0** = essential to the first usable release (v0.1); **E1** = essential to the full planned product, added after v0.1; **O** = optional enhancement after demonstrated need; **F** = future/conditional. E1 is not deleted or optional. Release labels are proposals rather than dates or delivery commitments.

| Release | Scope | Exit criterion |
|---|---|---|
| v0.1 Foundation | Private login; profile/availability; goals; roadmap import/versioning; Today; planner; learning notes, sessions and evidence; simple revision queue; backup/export; deployment | One real learning workflow persists across devices; access, history and date rules tested |
| v0.2 Learning intelligence | Full lifecycle, practice, assessments, mistakes, competency, richer revision, weekly/monthly reviews, adaptive scheduling and analytics | Demonstrated ability can be assessed, verified and rescheduled without erasing history |
| v0.3 Career & projects | Project engineering, portfolio, applications, interviews, role requirements and readiness | Actual projects and job applications tracked with linked evidence |
| v0.4 Mentor & growth | Contextual AI modes, approval gates, professional 90-day cycles, role/roadmap transitions, supported automations | AI can propose changes safely; core works if AI fails; transition tested |
| Later | Optional integrations and advanced features | Only after a real workflow need, feasibility check and owner approval |

The full requirements are specified below regardless of release. v0.1 includes manual evidence capture and a baseline revision workflow, not a comprehensive automatic competency engine. Before v0.3, the user may record employment/project activities as ordinary tasks or keep existing trackers; do not pause applications while building software.

### 2.1 Reconciliation of overlapping or conflicting requirements

| Original + upgrade | Consolidated decision |
|---|---|
| Fixed 24-week roadmap vs universal architecture | Initial curriculum is data, never hardcoded in app logic; stable reusable topics and versioned roadmap membership |
| Separate mathematics, programming and tests | One practice/assessment model with activity types, rubrics and subject-specific views |
| Learning completion vs mastery | Lifecycle status, attendance/time, assessment results and competency are separate |
| Original six hours learning, four projects, two placements vs revision/assessment | Original baseline retained; proposed adjusted capacity in §6; revision and assessment within total, no double counting |
| Fixed 0/1/3/7/14/30/60/90 days vs adapt from actual review | Default offsets plus a documented reset/adjustment policy; one next due item, not eight overdue tasks |
| AI-driven planning vs reliable scheduling | Deterministic capacity/dependency validation; AI proposes explanations and changes, owner approves material changes |
| Separate dashboards and progress trackers | Shared records and derived views, no independent mutable copies of totals |
| Full system vs manageable single-user build | Narrow MVP, phased essential scope, optional enhancements deferred |
| Early professional advancement vs future implementation | Transition/history and basic 90-day cycles essential to full product; employer integrations and advanced features future |

## 3. User experience and workflows

### 3.1 Navigation and information architecture

| Main workspace | Secondary views / capabilities |
|---|---|
| Today | Next action, current topic, task list, due revision, assessments, project and career tasks, deadlines, weaknesses, weekly actual vs planned |
| Plan | Goals, roadmap library, curriculum editor/import, daily/weekly/monthly calendar, backlog, availability |
| Learn | Topic workspace, resources, notes, coding and mathematics practice, evidence |
| Review | Revision queue, flashcards, assessments, mistake journal, competency and retention |
| Build | Projects, requirements, milestones, testing, deployment, documentation, portfolio |
| Career | Role requirements, applications, interviews, communication, professional growth |
| Insights | Study/habit analytics, weekly/monthly reviews, progress history |
| Mentor | Contextual tutor, coach, examiner, supervisor and strategist; proposed actions |
| Settings | Account, preferences, AI controls, export/restore |

This grouping is a proposed sitemap, not a final screen design. MVP navigation exposes only functional screens: Today, Plan/Roadmap, Learn, Revision and Settings. Future sections may be hidden rather than shown as dead-end buttons.

### 3.2 Primary workflows (user journey and expected result)

| ID / workflow | Trigger, steps and result | Failure / alternative |
|---|---|---|
| W01 Onboard | Sign in → set profile, capacity and timezone → preview/import roadmap → choose active roadmap → create first plan | Invalid import gives precise errors; empty state offers setup; no public access |
| W02 Daily learning | Open Today → choose eligible task → read/learn → practise → log actual time and evidence → mark activity complete → see next review | Missing evidence leaves skill unchanged; interrupted session can be saved or deferred |
| W03 Revision | Open due queue → attempt recall/code/problem → record result, hints and gaps → compute next review → update plan | Missed reviews consolidate; failed recall triggers remedial practice |
| W04 Assessment | Select diagnostic/topic/other assessment → attempt without solutions → submit → score/rubric → feedback and mistakes → reassessment | Hint/answer request marks assisted; draft preserved; no independent promotion without evidence |
| W05 Weekly adjustment | Compare plan vs actual → record blockers → review deadlines, gaps and backlog → preview revised capacity-limited plan → approve | Conflicts or impossible deadlines surface; no silent overload |
| W06 Roadmap change | Import/create new version or different roadmap → map shared topics → preview changes → activate or pause → retain history | Reject cycles/invalid references; unmatched topics need review; no destructive overwrite |
| W07 Project lifecycle | Set problem/criteria → plan milestones → implement/test → deploy → verify → publish accurate portfolio evidence | Failed tests/deployments remain visible; project cannot be called deployed without verification |
| W08 Employment | Record real job description → compare verified skill evidence → decide/apply → track stages and follow-up → record feedback | No invented listing or automatic submission; incomplete data labeled unknown |
| W09 AI assistance | Choose mentor mode → retrieve relevant context → ask/receive guidance → inspect proposed changes → approve/reject | Quota, invalid output or outage leaves records intact; manual workflow available |
| W10 Transition to work | Update employment stage and capacity → choose 90-day goal → map workplace relevance → revise plan → retain student history | No unauthorized employer data; lower capacity accepted |
| W11 Backup and recovery | Export versioned records → save independently → validate restore into test/private workspace → reconcile | Corrupt or conflicting import rejected or reviewed before applying; prior records intact |

## 4. Functional requirements: foundations and curriculum

Requirements in §§4–9 use “shall” for required behavior at the stated priority. Each ID maps to acceptance criteria in §12; detailed task tickets can later split them without changing intent.

| ID / priority | Requirement |
|---|---|
| FR-01 / E0 | Private authentication for the sole authorized owner; disable public signup. Provide sign-in/out, session handling, owner-only access and documented account recovery. |
| FR-02 / E0 | Editable profile, study availability, timezone, academic deadlines, interview constraints, goals, milestones, career stage and preferences. Retain effective dates for material changes. |
| FR-03 / E0 | Create, import, preview, validate, update, activate, pause, complete and archive multiple roadmaps. Import structured curriculum (proposed JSON initially); retain prior versions. At least one real initial roadmap, no hardcoded topic lists in frontend. |
| FR-04 / E0 | Represent roadmap → stage → phase → module → topic membership → objectives/activities; reusable stable topic/skill IDs, ordered content, difficulty, estimated effort, target competency, priority and prerequisites. Curriculum belongs to versions; a topic may appear in multiple curricula. |
| FR-05 / E0 | Validate imports for required fields, duplicate IDs, missing references and prerequisite cycles; report errors before committing. Preview mapping of shared topics and changed objectives; preserve prior progress and attempts; require confirmation for destructive actions. |
| FR-06 / E0 | Today and planner shall create, edit, schedule, defer, complete and cancel tasks; support daily/weekly views, deadline, estimated minutes, status, type and linked topic/project/goal. Distinguish planned time from actual logged time. |
| FR-07 / E0 | Topic workspace shall show objectives, prerequisites, resources, notes, practice links, study logs and evidence. Record actual learning date, duration, assistance, source and activity outcome. Save draft notes and reopen them. |
| FR-08 / E0 | Record prerequisite links; display blocked/eligible status. Prevent routine scheduling of blocked work unless the owner explicitly overrides with a reason or diagnostic evidence. |
| FR-09 / E1 | Complete lifecycle progression and diagnostic-based skipping/re-entry per §5; record stage transitions and supporting evidence, not automatic mastery. |
| FR-10 / E1 | Monthly calendar, priority backlog, conflicts, schedule revisions, approved change history, recovery after interruptions and capacity-constrained rescheduling per §6. |

Roadmap changes: one primary active roadmap in the first release is a proposed simplification; store multiple roadmaps with independent history. The full product may allow concurrent secondary roadmaps within the same capacity budget. Shared skill evidence is reused only when objective and rubric match; changed criteria require reassessment, not automatic transfer.

## 5. Functional requirements: learning, revision and assessment

### 5.1 Complete learning lifecycle

1. Baseline knowledge assessment; 2. prerequisite verification; 3. conceptual learning; 4. guided practice; 5. independent implementation; 6. practical application; 7. knowledge evaluation; 8. mistake/gap identification; 9. revision and active recall; 10. competency verification; 11. long-term retention assessment; 12. advanced progression.

This is a repeatable stateful workflow, not a mandatory linear checklist. Diagnostics may justify skipping known stages. Failed evaluations return to the appropriate stage; retention continues after advancing. “Activity complete”, “topic learning complete”, “target competency met” and “review due” are independent properties. For conceptual subjects, use appropriate explanation or problem-solving evidence rather than forcing code.

| ID / priority | Requirement |
|---|---|
| FR-11 / E0 | Capture actual study sessions, notes, resource URLs, code/commit links, explanations, test results or other evidence. Preserve provenance, timestamps, assistance and links to objectives. Provide edit history or correction records for verified evidence. |
| FR-12 / E1 | Unified practice workspace for coding, mathematics, conceptual exercises and practical problems; store prompts, independent attempts, hints, corrections, rubric and results. Filter by topic, gap and difficulty. |
| FR-13 / E0 | Basic revision scheduler: create review item from actual learning date; show one next due date; log review attempt and rating; recalculate next due date; consolidate missed items; allow manual override with reason. |
| FR-14 / E1 | Support flashcards, active recall, explanations, coding, mathematics, mixed/cumulative exercises, practical challenges and previously incorrect questions. Adapt by difficulty, performance and retention; prioritize recurring gaps. |
| FR-15 / E1 | Assessments: diagnostics, topic quizzes, coding/math tests, weekly/module exams, monthly cumulative tests, projects, interviews, retention and industry readiness. Version questions and rubric; distinguish first attempts from reassessments. |
| FR-16 / E1 | Keep answers/solutions out of the pre-submission assessment response. Allow explicit reveal/hints, marking the attempt assisted. Save submitted answers, time, attempt number, question version, score/feedback, evaluator, gaps and evidence. Support manual and deterministic grading where applicable; AI feedback is advisory. |
| FR-17 / E1 | Track topic and skill competency L0–L5, target, priority, prerequisites, evidence, assessments, last practice/assessment, next revision, weaknesses and next action. Record verified level changes and retention status separately. |
| FR-18 / E1 | Mistake journal records incorrect answers, code/math/concept/debugging/project/interview errors, frequently forgotten concepts, root cause, corrective action, reassessment date, status and recurrence. Link to attempts/topics/evidence and generate corrective tasks. |
| FR-19 / E1 | Provide weekly and monthly evaluations plus cumulative review. Review plan vs actual, independent ability, misunderstandings, project and interview readiness, applications, workload realism, reasons for unfinished work and next three priorities. |

### 5.2 Revision policy (proposed deterministic baseline)

The requested default offsets are same day, day 1, 3, 7, 14, 30, 60 and 90 after actual learning. Store learning date, current step, last actual review date, next due date and review outcomes. Only one pending review per item; retain completed history. Dates are local calendar dates in the user's configured timezone, while event timestamps are stored unambiguously.

Proposed initial scheduling policy: same-day review due at learning completion; if successive reviews occur as scheduled and are successful, advance through the offsets. For late or early successful reviews, use the actual review date plus the difference between the next and current offsets (interval gaps: 1, 2, 4, 7, 16, 30, 30 days). A failed review schedules corrective learning and a next-day retry at an earlier step; partial/hinted recall stays at the same or earlier step with a shorter interval. After day 90, repeat at a configurable longer interval, initially 90 days. A recorded review must atomically complete the old item and set the next due date; repeated submission must not duplicate it. These rules are transparent defaults, not a claim of scientifically optimal spacing.

Example: learning on 14 December → same-day recall → 15 December → 17 December → 21 December if successful on time. If the day-3 review occurs on 19 December, a strong result schedules the next review four days later, on 23 December, rather than creating multiple overdue reviews. Weak recall triggers remediation and a shorter interval.

### 5.3 Competency and evidence rules

| Level | Definition and minimum evidence category |
|---|---|
| L0 | No demonstrated knowledge; unknown/unassessed represented distinctly in UI |
| L1 | Conceptual awareness: recognition and basic explanation |
| L2 | Understanding and guided implementation: supported exercise or explained example |
| L3 | Independent implementation: qualifying unaided task and rubric, with verifiable evidence |
| L4 | Application to unfamiliar practical problems: novel problem, reasoning, working result and evaluation |
| L5 | Professional design, evaluation and troubleshooting: substantial evidence of design choices, optimization, reliability and troubleshooting |

Use topic-specific rubrics; a generic percentage or AI score alone cannot promote competency. A task checkbox never promotes competency. Owner verifies evidence; record evaluator and assistance status. Later poor retention flags “needs reassessment”; historical achievement remains. Current verified level may be revised after evidence-based review, with prior level and reason preserved. Target levels are per roadmap/role and not requirements to master every complementary skill.

Graduation targets from the original: independent foundations (Python, SQL, data analysis/cleaning, Git, statistics) generally L3; introductory practical competency (ML, testing, APIs, database design, deployment) typically L2 with L3 where relevant; basic comprehension/limited implementation (JS/TS, architecture, cloud/DevOps, Applied AI) L1–L2. Exact topic rubrics and role-specific thresholds require approval during technical design.

### 5.4 Mistake resolution

Open → corrective practice → reassessment → resolved; allow reopening on recurrence. Store observed error, contextual attempt, proposed/confirmed root cause, action, evidence and resolution criteria. “Resolved” requires successful corrective evidence or explicit owner confirmation with reason. Reuse recurring gaps when generating practice/review items. Avoid duplicate mistakes for the same pattern by linking occurrences, not deleting history.

## 6. Functional requirements: planning and adaptation

| ID / priority | Requirement |
|---|---|
| FR-20 / E0 | Set weekly capacity and daily availability; add academic commitments, deadlines and interview blocks. Validate scheduled minutes against available capacity. Manual scheduling must identify conflicts and allow explicit correction. |
| FR-21 / E1 | Generate or assist with daily/weekly/monthly planning using eligibility, deadlines, priority, due reviews, weak areas, time estimates, project dependencies and career needs. Preview significant changes and retain reasons, original plan and approved revision. |
| FR-22 / E1 | Manage backlog with deferred, blocked, cancelled, completed and scheduled states; missed tasks return to prioritized backlog or consolidate, not duplicate. Allow split, merge, reschedule, shorten or drop optional work. Produce recovery plan after interruptions. |
| FR-23 / E1 | Daily/weekly/monthly review, progress analytics and habit/consistency tracking from actual study sessions, task records and assessments; no duplicate manual entry or misleading streak pressure. |
| FR-24 / E1 | In-app reminders for due reviews, upcoming deadlines, follow-ups and assessments; compute due status on access. Optional scheduled notifications only after configured and tested (FR-37). |

### 6.1 Capacity and prioritization rules

Original baseline: 6 hours technical learning/independent coding, 4 project/testing, 2 placements/communication, up to 3 additional practice. The upgrade requires that revision and assessment fit within this budget. Proposed starting distribution:

| Category | 12-hour week | 15-hour week |
|---|---:|---:|
| Learning and independent coding | 4 h | 5 h |
| Revision | 1.5 h | 2 h |
| Assessments | 0.5 h | 1 h |
| Projects and testing | 4 h | 4.5 h |
| Placements and communication | 2 h | 2.5 h |
| Total | 12 h | 15 h |

These are defaults, not mandatory quotas. Early weeks can use project allocation for small practical deliverables; later weeks can devote more to project milestones. Integrated activities count their elapsed time once, even if linked to several competencies. Academic work is protected outside the configured career-learning capacity or reserved explicitly within it, never counted twice.

Original 120-minute learning session: concept 30, guided example 20, independent coding 40, project/practical application 20, revision and recording 10. An alternative mixed session may reserve explicit assessment and spaced-recall time by reducing concept/tutorial time. Adapt for mathematics, interviews and projects. Every session should produce an observable result; no progress credit for passive viewing alone.

Priority when time is constrained: (1) Python/programming logic; (2) SQL/databases; (3) analytics; (4) statistics; (5) projects; (6) placements; (7) ML; (8) testing/APIs; (9) deployment; (10) TypeScript literacy; (11) introductory GenAI; (12) advanced optional content. Recruitment opportunities and hard deadlines may override this order. Maintain ongoing employment preparation even during technical study.

Suggested deterministic selection: reserve hard commitments and deadlines; filter tasks by prerequisites; rank remaining eligible work by urgency, goal priority, due revision/weakness and required competency; fit into available slots; place unfitted tasks in prioritized backlog, not beyond capacity. Flag impossible obligations and ask the owner to choose trade-offs. AI may suggest alternatives but must not bypass the validator. Score weights and slot granularity remain technical-design decisions.

### 6.2 Planning outputs

Each week shall include week number/dates, three priorities, prerequisites, topics, daily tasks, estimates, at most three appropriate resources per topic, independent coding and mathematics exercises where applicable, implementation/testing milestones, interview and communication tasks, deliverables, assessment, completion criteria and difficult topics requiring review. Monthly plans retain objectives and dependencies while adjusting dates. Daily review records actual time, evidence, blockers, and next action; weekly and monthly reviews retain prior plans and proposed corrections. If procrastination occurs, recommend a small measurable immediate task; repeated failure prompts prerequisite revision rather than greater workload.

## 7. Functional requirements: projects and career

| ID / priority | Requirement |
|---|---|
| FR-25 / E1 | Project workspace for problem, requirements, success criteria, dataset provenance/license, architecture, stack justification, schema, repository, milestones, tasks and dependencies; only one major active project by default. Support changing project choice with rationale. |
| FR-26 / E1 | Link implementation, data validation, tests (manual, automated and API), security checks, logs, deployment, verification, documentation, limitations and interview preparation. Store evidence and status; distinguish local prototype from deployed product. |
| FR-27 / E1 | Portfolio/resume/LinkedIn preparation and evidence-linked project descriptions. No invented metrics, users, achievements, business impact or deployment. |
| FR-28 / E1 | Application tracker: company, role, location, original JD, required/preferred skills, demonstrated skills/gaps, source/date, application date/status, interview stage, follow-up, feedback, next action and opportunity quality. |
| FR-29 / E1 | Interview workspace: aptitude, DSA fundamentals, Python/SQL/data science/testing questions, mock interviews, spoken English, technical explanations and recorded feedback; link mistakes to reassessment. Support campus/off-campus, alumni networking and internships. |
| FR-30 / E1 | Compare real fresher job requirements (India job market) against verified skill evidence; distinguish must-have vs preferred and unassessed vs missing. Retain source and collection date. Never invent vacancies or use unverified job claims. |
| FR-31 / E1 | Opportunity evaluation: technical responsibilities, mentorship, relevance, financial sustainability and learning potential; flag recruitment fees, fraudulent or certificate-only offers. Start applying as soon as minimum relevant evidence is demonstrated; do not wait for entire curriculum. |
| FR-32 / E1 | Support employment transition, reduced study capacity, workplace-relevant goals and 90-day professional development cycles without resetting learning history. Each cycle records one main skill, rationale, workplace relevance, implementation, deliverable, evidence and career progression objective. |

### 7.1 Target employment roles

Primary: Data Analyst Intern, Data Science Intern, BI Intern, Junior Data Analyst. Alternatives: Data Quality Analyst, Software Testing Intern, QA Automation Intern, ETL/Database Tester, Python Developer Intern, Graduate Engineer Trainee. Stretch: Junior Data Scientist, ML Intern, Junior Data Engineer, Applied AI Intern. Advanced AI Engineer and FDE are not compulsory fresher targets. The roles are user goals, not evidence of present openings. Readiness is a skill-by-skill comparison, not a fabricated percentage or automatic job rejection. Periodically review real job descriptions and reliable industry/technical sources; distinguish established, growing, experimental, overhyped and irrelevant technology. Source evidence and dates; avoid reactive roadmap changes.

### 7.2 Initial project portfolio and standards

Two substantial independently developed deployable projects before graduation are the intended target, subject to real capacity. A third is optional. Keep one major active project at a time; adjust choices when a more relevant problem is found.

| Project | Required scope |
|---|---|
| Retail Data Intelligence Platform | Public retail transaction dataset, requirements, PostgreSQL, SQL, Python/Pandas, ingestion/ETL, automated data validation, EDA, KPIs, dashboard, testing, deployment and documentation |
| Predictive Customer Intelligence System | Public customer data, schema, preprocessing, statistics, ML model comparison/evaluation, FastAPI, UI and basic TS when appropriate, database connectivity, Postman/Pytest, Docker, cloud deployment, CI/CD and documentation |
| AI-Powered Data Intelligence Assistant (optional) | Python/TS/PostgreSQL, LLM API, natural-language querying, verified analytical answers, RAG if justified, tool calling, evaluation, DB security and deployment; advanced work after employment |

Each major project shall cover all 25 original engineering checkpoints: (1) problem; (2) target users/business requirements; (3) success criteria; (4) dataset source/permission; (5) architecture; (6) stack justification; (7) schema; (8) repository/folder structure; (9) environment; (10) ingestion/processing; (11) analysis/model; (12) backend when needed; (13) frontend when needed; (14) manual tests; (15) automated tests; (16) API tests; (17) validation; (18) security/secrets; (19) error handling/logging; (20) deployment; (21) post-deployment verification; (22) documentation; (23) limitations/improvements; (24) resume-ready description; (25) project interview questions. Use simplest suitable infrastructure. A working notebook is not sufficient evidence of deployment. CareerOS itself should not displace either core data portfolio project.

### 7.3 Professional advancement

Stage A: approximately 24-week industry-entry foundation. Stage B: actively secure internship/trainee/entry role alongside learning. Stage C: professional advancement through work, projects, mentorship, internal transitions and sustainable study; no assumed career break. After employment, default 5–7 hours/week when sustainable. Use employer data and systems only with authorization.

Advanced learning catalog (not mandatory fixed sequence): advanced statistics, experimentation, forecasting, ML, feature engineering, explainability and optimization; advanced SQL, pipelines, warehouses, cloud data, distributed processing and data quality; advanced Python/TS where relevant, backend, testing, Docker, CI/CD, cloud, system design, monitoring and security; deep learning, neural networks, backpropagation, PyTorch, CV, NLP, transfer learning; tokenization, embeddings, attention, transformers, foundation/open-source models, LLM APIs, structured output, fine-tuning, LoRA/PEFT; RAG, vector DB, hybrid retrieval, reranking, tool calling, MCP, agents/workflows, evaluation, AI security/reliability, MLOps/LLMOps and multimodal AI. Choose according to actual job relevance, not hype or rigid calendar.

## 8. Functional requirements: mentor and automation

| ID / priority | Requirement |
|---|---|
| FR-33 / E1 | Context-aware AI mentor modes: tutor, practice/revision coach, examiner, debugging mentor, project supervisor, career strategist, interview coach, planning assistant, accountability partner and professional mentor. Retrieve relevant records with owner authorization. |
| FR-34 / E1 | Teach what/why, prerequisites, industry use, underlying concepts, beginner examples, implementation, independent exercises, hints before full solutions, mistake correction, project application and ability to explain/implement independently. Use progressive difficulty. |
| FR-35 / E1 | AI suggestions are typed, validated drafts with rationale and referenced record IDs. Require approval for material plan/roadmap, competency and goal changes. Store accepted/rejected decisions; do not let models directly execute arbitrary SQL, change permissions or overwrite history. |
| FR-36 / E1 | Keep non-AI core working under unavailable provider, quota, invalid output or network failure; report error and allow manual operation. Show whether feedback is AI-generated or owner verified. Minimize context and avoid sending private employer data, secrets or irrelevant personal records. |
| FR-37 / O | Scheduled processing, browser push or Telegram reminders, optional calendar integration, only with opt-in/configuration, delivery-status reporting, idempotent runs, retry limits and tested timezone behavior. Support daily check-ins, follow-ups, deadlines and weekly/monthly review prompts. No promise of delivery until integration is verified. |
| FR-38 / O | AI-assisted curriculum import, question generation, job-description extraction, optional advanced analytics, portfolio publishing, voice mock interviews, offline sync and richer habit visuals. Imported/generated content is reviewed before becoming authoritative. |
| FR-39 / F | Secure online code execution, semantic knowledge search/RAG, advanced AI evaluation, approved live job feeds, workplace integrations and specialized roadmaps. Separate feasibility, security and cost review required. No arbitrary untrusted code execution in the main backend. |

The user's original mentor instructions remain the policy baseline; future prompt revisions are versioned. AI outputs should identify uncertainty, not claim to have verified jobs or assessed actual ability without evidence. Job collection and industry reviews are manual or supported-source assisted initially. No automated applications or contact outreach. The scheduler should calculate dates/capacity and the database should enforce persistence and authorization; the model is not the system of record.

## 9. Functional requirements: dashboard, reviews and data portability

| ID / priority | Requirement |
|---|---|
| FR-40 / E0 | Home prioritizes today's tasks, current topic, due revisions, weekly planned vs actual hours and next action. Surface actual deadlines and linked project/career tasks when present. Empty/unassessed states must be explicit; no synthetic metrics in production. |
| FR-41 / E1 | Extend Home with pending assessments, current weaknesses, verified competencies, project milestones/test/deployment status, submitted applications/interviews, communication practice and blockers. Detailed analytics remain secondary. |
| FR-42 / E1 | Derive study/activity, competency and retention analytics from source records; filter by period/roadmap; show task counts, planned vs actual minutes, independent attempts, assessments and competency changes without conflating them. |
| FR-43 / E0 | Export versioned structured records (proposed JSON plus CSV where useful), including IDs/relationships, settings, learning history and evidence references. Document export of external evidence separately. Provide validated restore workflow; reject invalid or incompatible data without destructive partial changes. |
| FR-44 / E0 | User controls editing, archiving and explicit deletion; require confirmation for destructive operations. Historical attempts, versions and evidence should normally be archived/corrected, not overwritten. Provide clear export/delete implications. |

Metrics definitions: planned minutes are scheduled estimates (retain baseline and current plan); actual minutes are sum of valid distinct logged sessions; task completion is count of completed tasks over selected eligible scheduled tasks; competency is verified ordinal L0–L5, not percent; retention is outcome of dated review attempts, not a prediction of future recall; application count is recorded submissions, not saved listings. No division by zero; show no data or not assessed where appropriate. A single evidence record may link to multiple objectives, but a study session contributes time once.

## 10. Technical, data and design constraints

### 10.1 Proposed architecture (not a finalized system design)

| Area | Baseline choice / constraint |
|---|---|
| Frontend | React + TypeScript + Vite, responsive app; Tailwind CSS and accessible shadcn/ui primitives; Lucide; calendar/charts only when justified |
| Database and identity | Supabase PostgreSQL and Auth, owner-only Row Level Security on all personal tables and relevant storage; relational migrations and seed data |
| Backend | Small modular Cloudflare Worker for privileged operations/AI/scheduled jobs as needed; direct Supabase data access only under RLS; no microservices or unnecessary server for v0.1 |
| AI | Provider adapter; Cloudflare Workers AI proposed; optional Ollama local or manual mentor workflow, no dependency on a paid API; choose model/free quota at implementation |
| Hosting and delivery | Cloudflare Pages/Workers, free provider subdomain, private GitHub repository, migrations and CI checks; PWA installability as an enhancement after responsive web works |
| Validation/test | Shared validation (Zod proposed), Vitest for business rules, integration checks for database policies, Playwright for critical workflows |
| Portability | Open data formats, database exports, source code and documented restore; no vector DB, agents, model training or Kubernetes for initial scope |

These choices preserve the earlier stack. Actual service quotas, account eligibility, availability, model pricing and terms must be checked at setup and before launch. Free cloud hosting is conditional, not perpetual. No paid plan, usage overage or custom domain without explicit approval; if a service cannot enforce zero-cost use, disable that operation or choose an alternative. Local SQLite/Ollama is a possible fallback, not simultaneous infrastructure; local access requires the machine to run. The 8 GB laptop favors lightweight tools/cloud inference. No current vendor pricing claim is needed for this requirements baseline.

### 10.2 Conceptual data model (shared records, not SQL schema)

| Entity group | Core records and relationships |
|---|---|
| Identity/goals | Owner profile, settings, availability, career stage, goals/milestones, deadlines |
| Curriculum | Roadmaps, immutable published versions, enrollment/status, stages/phases/modules, reusable topic catalog, version membership and objectives, prerequisites, resources |
| Planning | Tasks linked to topic/goal/project/revision/assessment; schedules, baseline and revised snapshots, change reasons, capacity slots |
| Learning | Study sessions, notes, learning events, practice attempts, resources, evidence; retain version/objective references |
| Revision | Review items, flashcards, completed review attempts, current schedule step and next due date |
| Evaluation | Assessments, versioned questions/rubrics, attempts, answers, scores and feedback; references to mistakes and evidence |
| Competency | Skills, topic-to-skill mapping, targets by roadmap/role, current verified level, level history, retention status and evidence links |
| Mistakes | Gap record, occurrences, root cause, corrective actions and reassessment links |
| Projects/career | Projects, milestones, testing, deployment, portfolio, role/JD requirements, applications, interviews, professional cycles |
| Reviews/mentor | Daily/weekly/monthly reviews, mentor settings/messages, recommendations/decisions; notification and run records if integrated |

Separate mutable catalog descriptions from immutable snapshots used in past evaluations. Preserve stable IDs and version references. Uniqueness constraints prevent duplicate active revision items; foreign keys prevent orphan records; ownership is enforced server-side; destructive changes require explicit confirmation. All core data changes should be transactional where multiple records must stay consistent. Store timestamp and local calendar date appropriately, not ambiguous time strings. Actual physical tables, indexing and migration plan belong to Phase 2.

### 10.3 Non-functional requirements and design quality

| ID | Requirement / proposed measurable target |
|---|---|
| NFR-01 Security | Only authorized owner reads/writes private records; enforce RLS and backend token verification; least privilege, no public registration; secrets server-side; deny default access, test invalid/expired tokens and anonymous access. |
| NFR-02 Privacy | Minimize stored personal data; no secrets or unnecessary private context in logs/AI payloads; owner controls exports/deletion; document provider data handling before AI enablement. |
| NFR-03 Reliability | Refresh/logout/restart must not lose committed records; failed network writes reported and retriable, never falsely shown as saved; idempotent imports/reviews and notification jobs where applicable. |
| NFR-04 Performance | Proposed MVP target: initial Today usable within 3 seconds under a documented typical connection/test setup; local core interaction feedback within 300 ms; AI requests separately display pending/error status. Measure on target device, not assume. |
| NFR-05 Responsive/accessibility | Usable from 360px mobile width through desktop; keyboard navigation, visible focus, semantic labels, accessible errors, contrast target WCAG 2.2 AA; no clipped content or horizontal scroll for core daily screens. Test manually and with automated checks. |
| NFR-06 Maintainability | Feature-oriented modules, type safety, reusable design tokens, clear business logic separate from UI, migrations and documentation, versioned decisions; no duplicate sources of truth or unnecessary dependencies. |
| NFR-07 Cost control | Target ₹0 recurring service cost within limits; set usage guards, expose quota failure, never silently enable paid services. Internet/electricity excluded; recheck provider terms. |
| NFR-08 Backup/recovery | Proposed weekly independent exports and before schema/import changes; documented restore tested with representative data. No guarantee of managed backups on free plan. |
| NFR-09 Observability | Record actionable errors and job-run states without exposing private content; surface failures and allow manual retry. Do not claim notification delivery without confirmation. |
| NFR-10 Product quality | Real persisted data; working buttons; explicit loading, empty, error, success and disabled states; no fictional numbers or misleading progress, no gratuitous gradients/glass effects/animations; simple navigation and consistent typography, spacing, contrast and icons. |

Provisional design direction: Editorial Minimal with Linear-inspired organization; restrained neutral surfaces and a single purposeful accent; typography and tokens to be approved after wireframes. The user's dislike of AI-slop is a usability and engineering requirement, not just visual style. A real reference workflow and tested controls take precedence over visual embellishments. No AI-generated application code in Phase 0.

## 11. Delivery, governance and risk

### 11.1 Development gates

| Phase | Deliverable / gate |
|---|---|
| 0 Product definition | Approve this PRD, workflow boundaries, MVP, assumptions and release priorities |
| 1 UX | Research existing products; sitemap, low-fidelity Today/Plan/Learn/Revision/Settings, mobile and error states; approve design direction and tokens |
| 2 Technical design | Physical schema and RLS, architecture decision records, data contracts, revision/scheduling rules, test plan, migrations and curriculum import specification |
| 3 Foundation | Private repository, project scaffold, authentication, owner access controls, database and staging deployment verified |
| 4 MVP vertical slice | Real import, plan, log, evidence, review and export through UI and persistence; run MVP acceptance suite |
| 5 Learning intelligence | Assessments, gaps, competency, adapted schedules and analytics verified |
| 6 Career management | Projects, portfolio, applications, interviews and readiness verified |
| 7 Mentor and progression | Context-aware AI, approval and quota handling, professional cycles and any selected integrations verified |
| 8 Production readiness | Regression, privacy/security, accessibility, mobile, backups, deployment documentation and real-use iteration |

Use small changes and one end-to-end feature at a time. PRD is repository-controlled as `docs/product-requirements.md`; subsequent design docs and ADRs reference requirement IDs. Keep personal seed/profile data separate from public code; repository private. An AI coding assistant should read approved requirements, implement only the assigned scope, preserve conventions, report changes and limits, run lint/typecheck/test/build, and never introduce paid services or mock production behavior without explicit approval. Human owner approves material decisions. No build milestone is claimed complete unless demonstrated.

### 11.2 Risks and contingencies

| Risk | Mitigation / fallback |
|---|---|
| Planner becomes another procrastination project | Timebox development, prioritize v0.1 vertical slice, keep using existing simple study/application tools, stop optional features until real need |
| Curriculum too broad for graduation | Capacity-based schedule; prioritize core employable skills; defer TS/advanced AI; apply before mastery |
| Learning superficial or AI dependent | Record assistance; independent exercises and rubric; verified evidence and spaced reassessment |
| Missed weeks/exams/interviews | Reserve deadlines, consolidate backlog, reduce optional content, revise capacity; no workload doubling |
| Free service quota/pausing/terms | Guard AI calls, manual core fallback, regular export and restore; no paid auto-upgrade; consider local setup |
| Data loss/unauthorized access | Private repo, RLS tests, protected secrets, export/restore and migration rollback; minimize sensitive data |
| AI hallucination or unsafe recommendation | Source-linked evidence, schema validation, explicit approval, manual fallback and feedback provenance |
| Excessive complexity/inconsistent UI | Modular monolith, feature boundaries, design tokens, small PRs, tested workflows rather than decorative screens |
| Unreliable job feeds or fraudulent offers | Manual verified JD entry first, source/date, no invented listings, use authorized sources only |
| Poor mobile accessibility | Test at 360px and desktop; keyboard/accessibility checks and real user review |

### 11.3 Decisions and open questions

The following are proposed decisions, not new user mandates: release numbering; one primary roadmap at launch; structured JSON import/export; sitemap grouping; deterministic interval-gap policy and post-day-90 review; initial adjusted time distribution; provisional performance/accessibility targets; use of one serverless backend only when required; Editorial Minimal visual direction. All can be changed without removing original requirements.

Open for Phase 1/2: final visual tokens and screen density; exact import schema and canonical topic mapping rules; task duration/granularity and ranking weights; assessment rubrics and independent-evidence thresholds by subject; exact recovery and retention-demotion rules; provider/model choice and verified free-tier caps; reminder channel; restore scope for external files; how many concurrent active roadmaps are genuinely useful. None blocks approval of the product goal or design of the first workflow. No external market research or live provider configuration was performed for this PRD.

## 12. Acceptance criteria and test plan

Acceptance tests are specified, not executed. “Given / when / then” describes observable behavior. MVP release requires all E0 criteria and applicable NFR gates; later releases require their corresponding criteria and regression of earlier tests. Tests must use a disposable account/workspace or fixtures, never invented user progress in the live workspace.

| Test / requirement | Given / when / then |
|---|---|
| AC-01 · FR-01 | Given an owner account and anonymous/non-owner session, when each requests or changes private data, only the owner succeeds; logout removes access and public signup is unavailable. |
| AC-02 · FR-02, 20 | Given 12 h availability and a fixed academic event, when profile and availability are edited, values persist and overlapping or >12 h schedules are rejected or flagged for correction. |
| AC-03 · FR-03–05 | Given a valid 24-week structured curriculum, when imported, the owner sees all topics and prerequisites; importing a bad file, duplicate ID or cyclic dependency produces errors without partial writes. |
| AC-04 · FR-03–05, 44 | Given completed work in roadmap v1, when v2 or a different roadmap is activated, v1 evidence, notes, attempts and dates remain accessible; matching shared objectives retain evidence and changed objectives are marked for review. |
| AC-05 · FR-06, 08 | Given eligible and blocked topics, when creating/scheduling tasks, only eligible ones schedule normally; a blocked override records reason. Editing, deferring and completing tasks persists after reload. |
| AC-06 · FR-07, 11 | Given a 30-minute task and a 20-minute actual session, when saving notes and evidence, the dashboard shows 30 planned and 20 actual, not 50; the same data appears on phone and laptop. |
| AC-07 · FR-13 | Given learning on 14 Dec 2026, when successful same-day/day-1 reviews occur, due dates become 15 Dec and 17 Dec; late review on 19 Dec at day-3 step schedules 23 Dec. Only one next review exists; retrying the same submission does not duplicate it. |
| AC-08 · FR-13–14 | Given a failed/missed review, when results are recorded, a shorter corrective review is scheduled; all historic results remain; overdue duplicates are not created. |
| AC-09 · FR-09, 12 | Given diagnostic evidence and a later practice failure, when progressing or regressing a topic, stage and evidence are recorded; activities do not automatically grant competency. |
| AC-10 · FR-15–16 | Given a versioned assessment, when starting an attempt, no solution is present in the pre-submission payload; submission retains answers, rubric, score and feedback. A second attempt is separate. Revealed answers/hints mark it assisted. |
| AC-11 · FR-17 | Given an assisted task and an independently verified qualifying task, when promotion is requested, assisted work alone cannot satisfy L3; qualifying evidence and owner approval can. History and retention flags remain visible. |
| AC-12 · FR-18 | Given a failed loop exercise, when recording a mistake, the journal links to the attempt, corrective task and reassessment; successful corrective evidence resolves it and recurrence can reopen it. |
| AC-13 · FR-19, 23 | Given a week of study logs, when reviewing, plan/actual, blockers, competency, project/interview/application status and next priorities are displayed without double counting. Monthly review retains the weekly history. |
| AC-14 · FR-21–22 | Given three missed days and a placement interview, when generating a recovery plan, hard commitments and due reviews fit within remaining capacity, optional tasks defer, blocked work remains blocked and the original plan plus rationale is retained. |
| AC-15 · FR-24 | Given a due review and follow-up, when opening the app, the in-app reminders appear. No off-app notification claim is shown unless a configured delivery path exists. |
| AC-16 · FR-25–26 | Given an active project with failed tests or an unverified deployment, when evaluating completion, it cannot be presented as successfully deployed; passing evidence, verification and documentation are linked before completion. |
| AC-17 · FR-27 | Given portfolio evidence and no validated impact metric, when creating a project description, it cites evidence and omits invented impact/usage claims. |
| AC-18 · FR-28–31 | Given a real manually entered JD, when comparing verified skills and logging an application, must-have/preferred/unknown are separate, source and application date persist, follow-up and feedback can be recorded; saving a listing is not counted as applying. |
| AC-19 · FR-29 | Given a mock interview, when feedback is saved, weak topics and communication practice are linked to reassessment; original attempt remains intact. |
| AC-20 · FR-32 | Given a student history and changed employment capacity of 6 h/week, when starting a professional cycle, old learning and projects remain and a capacity-limited 90-day goal with deliverable is available. |
| AC-21 · FR-33–35 | Given a mentor request, when context is retrieved and a plan change proposed, only relevant owner records are used; no material change persists without approval; invalid suggestions fail validation. |
| AC-22 · FR-36 | Given AI quota exhaustion or provider error, when using Today, plans, notes, logs, revision or manual assessment, core operations continue and an honest error/fallback appears. |
| AC-23 · FR-37 | If an external reminder integration is enabled, a test delivery uses the correct local date/time, retry does not duplicate notifications, failed runs are visible and disabled schedules send nothing. |
| AC-24 · FR-38–39 | Optional/future feature gate: each selected enhancement has its own approved scope, permission/cost/security tests and working fallback; no unbuilt capability is advertised. |
| AC-25 · FR-40–42 | Given no data and then real logs/attempts, Home shows honest empty state and derived values, no invented percentages; detailed analytics do not obscure today's actionable priorities. |
| AC-26 · FR-43–44 | Given representative private data, when exporting and restoring into a test workspace, IDs, relationships, dates and history are preserved; corrupt import is rejected and destructive deletion requires confirmation. |
| AC-27 · NFR-01–03 | Verify direct API requests, invalid tokens, owner/non-owner access, protected keys, reload, failed network write and repeat submissions. No unauthorized disclosure or false saved state. |
| AC-28 · NFR-04–06, 10 | Test 360px and desktop, keyboard/focus/contrast, loading/empty/error/success states, documented performance targets, typecheck/lint/build/tests and consistent design tokens. No dead controls or dummy production records. |
| AC-29 · NFR-07–09 | Verify free-tier configuration, no paid auto-upgrade, quota failure fallback, independent backup/restore, non-sensitive errors and retry behavior. |

### 12.1 Definition of done for every implementation ticket

- Requirement ID and acceptance test are linked; implementation matches approved scope.
- Production UI uses real data and handles loading, empty, error, success and disabled states. No fake controls or demo metrics.
- Input, authorization, business rules and database constraints are checked at appropriate boundaries.
- Relevant unit/integration/end-to-end tests pass; lint, typecheck and production build pass. Test evidence is recorded.
- Mobile and keyboard interaction reviewed; no unrelated redesign or unnecessary dependency.
- Migration and rollback/export implications documented; secrets and private data not committed.
- Known limitations and unfinished work explicitly stated; owner reviews before merging significant changes.

MVP release gate: W01, W02, W03 basic, W06 and W11 complete end-to-end; AC-01–08, AC-25–29 applicable portions pass, including private access and backup. E1-only behavior in mixed tests is not claimed until that release. No requirement is marked implemented at Phase 0.

## 13. Phase 0 approval checklist

- [ ] Product vision, profile and immediate employment objective accurate.
- [ ] E0/E1/O/F scope and release sequence accepted; no full-system code generation.
- [ ] Shared data, roadmap versioning and competency evidence principles accepted.
- [ ] Default revision and capacity policy approved for initial design or marked for adjustment.
- [ ] Proposed navigation and visual direction ready for wireframing.
- [ ] Free-tier constraints, privacy, no paid upgrades and fallback requirements accepted.
- [ ] Acceptance criteria and unresolved design decisions accepted as next-phase inputs.

Phase 0 ends when the owner approves the baseline. Next deliverable: a lean UX specification (sitemap, primary user flows, low-fidelity desktop/mobile wireframes and component/state inventory) before database schema or application implementation. Avoid producing a redundant SRS if this PRD plus later technical specifications already cover the need.

## Appendix A. Initial curriculum content (preserved baseline)

The six-month plan below is the first curriculum to seed or import; content is not compiled into application logic. Each month includes the original topic inventory and outcomes. Actual learning dates adapt to progress. The 24-week breakdown in Appendix B is a proposed allocation of this inventory, not a user-supplied fixed weekly schedule.

| Month | Topic inventory and outcome |
|---|---|
| 1 · Programming and CS | CS fundamentals; Python syntax, variables/data types, operators, conditions/loops, strings/collections, functions, OOP, file and exception handling, modules/packages; basic DSA, logic, debugging, Git/GitHub, terminal/Linux, virtual environments, introductory unit testing. Outcome: independently write, understand and debug Python. |
| 2 · DB, math and statistics | Relational databases, PostgreSQL, design, primary/foreign keys, CRUD, SQL, joins, aggregations, subqueries, CTEs, window functions, Excel, descriptive statistics, probability, distributions, correlation, linear algebra basics, DB testing and data integrity. Outcome: independently query, validate and interpret structured data. |
| 3 · Data science and engineering | NumPy, Pandas, Jupyter, collection, cleaning/preprocessing, EDA, missing values, outliers, visualization (Matplotlib/Seaborn), statistical interpretation, CSV/JSON, ETL, validation, HTTP/REST, Postman. Outcome: convert raw data into reliable business insights. |
| 4 · Applied analytics and software engineering | Power BI, Power Query, DAX, data modelling, KPIs, dashboards, storytelling, hypothesis testing/A-B testing, architecture, HTML/CSS, JS/TS fundamentals, modules/interfaces, frontend/backend communication, manual testing, test cases, bug reports, Pytest and deployment basics. Outcome: complete and deploy first substantial data application. |
| 5 · ML and quality | ML fundamentals, supervised/unsupervised, linear/logistic regression, classification, trees/forests, clustering, scikit-learn, feature engineering, evaluation, cross-validation, over/underfitting, leakage, pipelines, explainability, automated testing, reproducibility. Outcome: independently develop/evaluate a basic predictive model. |
| 6 · Applied engineering and industry entry | FastAPI, REST API, serving models, database connectivity, application integration, Streamlit or lightweight TS UI, API testing, Docker, env vars/secrets, cloud deployment, GitHub Actions/CI-CD, logs/health checks/security, documentation, technical interviews, portfolio. LLM APIs/intro AI only if foundations/projects are sufficiently complete. Outcome: end-to-end deployable portfolio and active applications. |

Integrated learning: Python → debugging/unit tests/automation; SQL → database testing/integrity; Pandas → cleaning/ETL/validation; statistics → experimentation/evaluation; APIs → backend/integration/Postman; TS → code comprehension/API consumption; ML → evaluation/reliability/testing; GitHub → version control/collaboration/CI-CD; projects → architecture/databases/security/deployment; GenAI → evaluation/verification/responsible use. Complementary skills are embedded, not separate long curricula.

## Appendix B. Initial 24-week roadmap and Week 1 launch plan (proposed seed)

This is a draft content allocation, not an approved calendar. Each week includes ongoing revision, assessment, placement and communication within capacity; advance only when sufficient evidence or an approved reprioritization exists. The planner must expand the weekly plans into daily tasks with the fields defined in §6.2. No assumption of current completion. Dates start when the owner activates the roadmap.

| Week | Primary topic and practical deliverable |
|---|---|
| 1 | Python/CS basics, terminal, Git, environments, variables/operators/input/output; independently write small scripts and record baseline |
| 2 | Conditions, loops, strings; solve control-flow problems unaided and debug mistakes |
| 3 | Collections, functions, basic DSA/logic; implement reusable functions and simple tests |
| 4 | OOP, modules, files, exceptions, debugging, introductory unit tests; small modular Python program |
| 5 | Relational design, PostgreSQL, keys, CRUD, integrity; small validated database |
| 6 | Joins, aggregations, subqueries; independently query sample business tables |
| 7 | CTEs, window functions, Excel, DB testing; query/report and integrity checks |
| 8 | Descriptive stats, probability, distributions, correlation, linear algebra basics; interpret and explain results |
| 9 | NumPy/Pandas/Jupyter, CSV/JSON, public retail dataset permissions; reproducible ingestion |
| 10 | Cleaning, missing values, outliers, preprocessing, validation; tested ETL component |
| 11 | EDA, Matplotlib/Seaborn, statistical interpretation; documented business insights |
| 12 | ETL, HTTP/REST, Postman, project requirements/schema; reliable retail data pipeline |
| 13 | Power BI/Power Query, data modelling, DAX/KPIs; retail dashboard baseline |
| 14 | Storytelling, hypothesis testing, A/B fundamentals; validated dashboard and analysis |
| 15 | Architecture, HTML/CSS, JS/TS basics, modules/interfaces and API communication; read/modify small integration |
| 16 | Manual tests, cases, bug reports, Pytest, deployment and verification; finish retail project documentation |
| 17 | ML fundamentals, supervised/unsupervised, regression/classification; customer project requirements/dataset |
| 18 | Trees/forests, clustering and feature engineering; model comparison |
| 19 | Evaluation, cross-validation, leakage, over/underfitting; valid reproducible evaluation |
| 20 | Pipelines, explainability, automated tests and reproducibility; evaluated customer model pipeline |
| 21 | FastAPI/REST, serving, DB connectivity; tested prediction endpoint |
| 22 | Streamlit or lightweight TS UI, integration, API tests, Docker, env/secrets; working app |
| 23 | Cloud deployment, GitHub Actions/CI-CD, logs, health checks, security; deployed verified project |
| 24 | Documentation, portfolio, technical interview and job readiness review; application priorities; introductory LLM API only if capacity/evidence permits |

### Week 1 — immediately actionable example (12 hours)

Three priorities: establish baseline and working environment; learn basic Python syntax/logic; produce independent code evidence and begin placement preparation. Prerequisites: laptop, Python installation, terminal/editor, Git; no assumed competency. Use up to three resources per topic: official Python tutorial (https://docs.python.org/3/tutorial/), Git book (https://git-scm.com/book/en/v2), and Python packaging guide for virtual environments (https://packaging.python.org/en/latest/guides/installing-using-pip-and-virtual-environments/). Links are proposed learning resources; validate access at use. The dates below are relative to activation and not an instruction to delay study until software is built.

| Day | 120-minute session and deliverable |
|---|---|
| 1 | 30 min diagnostic (no solutions first), 30 environment/terminal, 30 first Python scripts, 15 Git, 15 same-day recall/log. Evidence: baseline answers, working script and repository. |
| 2 | 30 variables/types/operators, 20 guided examples, 40 independent exercises, 15 due revision, 15 record errors/evidence. Evidence: three small scripts. |
| 3 | 25 strings/input/output, 15 examples, 40 independent problems, 20 basic math/arithmetic interpretation, 20 recall and journal. Evidence: input-based calculations and corrected mistakes. |
| 4 | 30 Boolean logic/conditions intro, 20 guided practice, 40 independent exercises, 20 testing/debugging, 10 review. Evidence: working conditional script and test examples. |
| 5 | 30 small practical program design, 50 implement independently, 20 test/debug, 20 commit/document. Evidence: mini utility with README and test cases (not a major portfolio project). |
| 6 | 30 independent assessment, 20 review/corrective action, 45 resume/role research and interview preparation, 15 spoken explanation, 10 weekly review. Evidence: attempt, errors, targeted role notes and next three priorities. |
| 7 | Rest or academic priorities; optional short recall only within available capacity; revise next week's plan. |

This example is intentionally adjustable; its category mix need not exactly equal the default allocation because setup and assessment are heavier in week 1. At week end, verify the user can run/edit scripts, explain types/operators and solve basic problems without full solutions; if not, revisit prerequisites rather than force advancement. Record actual time, assistance, tests and commit links. Mathematics begins with basic arithmetic/logic; deeper math is scheduled in month 2. Job preparation begins now, with actual applications when minimum relevant competency is demonstrated.

## Appendix C. Source traceability and completeness

Sources are user-supplied requirements, not external research. [S1] “Personal Career, Learning & Professional Development Planner,” original pasted document, sections 1–20. [S2] “Additional Planner Requirements — System Upgrade,” sections 1–12 in the same conversation. [S3] CareerOS architecture/design discussions and explicit Phase 0 request. The following mapping preserves each source section's purpose while removing duplicated storage and UI.

| Original S1 section | PRD coverage |
|---|---|
| 1 Role; 2 background; 3 direction | §§1, 7, 8 |
| 4 strategy; 5 six-month curriculum; 6 integrated approach | §§1, 7; Apps A–B |
| 7 projects; 8 engineering standards | §7.2, FR-25–27, AC-16–17 |
| 9 weekly planner; 10 daily study | §6, App B, FR-20–23 |
| 11 teaching; 12 competency | §§5, 8, FR-17, 34 |
| 13 placement; 14 application tracker | §7, FR-28–31 |
| 15 post-employment | §§7.3, 8, FR-32 |
| 16 dashboard; 17 accountability | §§6, 9, FR-19, 40–42 |
| 18 industry relevance; 19 priorities | §§1, 6, 7 |
| 20 initial planner outputs | App D and §§3–9, App B |

| Additional S2 section | PRD coverage |
|---|---|
| 1 roadmap independence | FR-03–05, §10.2, AC-03–04 |
| 2 complete lifecycle | §5.1, FR-09, AC-09 |
| 3 revision | FR-13–14, §5.2, AC-07–08 |
| 4 evaluation | FR-15–16, AC-10 |
| 5 competency | FR-17, §5.3, AC-11 |
| 6 mistake journal | FR-18, §5.4, AC-12 |
| 7 adaptive scheduling | FR-20–22, §6, AC-14 |
| 8 industry readiness | FR-28–32, §7, AC-18–20 |
| 9 integrated modules | §3, §§4–9, §10.2 |
| 10 dashboard/usability | FR-40–42, NFR-05/10 |
| 11 accountability/decisions | §§1, 6, 8, 11 |
| 12 implementation | §§2, 10–13, all acceptance tests |

## Appendix D. Required initial planner outputs

These are content and product-output requirements from S1 §20, not 20 separate applications. The PRD preserves them and provides initial content where appropriate; the working planner must generate/manage the rest as its feature releases become available.

| Output | Where managed / initial baseline |
|---|---|
| 1 Master beginner-to-advanced roadmap | Goals/Roadmaps; §§1, 7.3, App A |
| 2 Six-month timeline | Roadmaps; App A |
| 3 Detailed 24-week curriculum | Roadmaps; App B (expand per §6.2) |
| 4 Monthly objectives | Roadmaps/Plan; App A |
| 5 Weekly timetable | Plan; §6, App B |
| 6 Daily planner | Today/Plan; §6, App B |
| 7 Skill competency matrix | Review; §5.3 |
| 8 Mathematics learning tracker | Learn/Practice/Assessments; FR-12,15 |
| 9 Programming practice tracker | Learn/Practice; FR-11–12 |
| 10 Project development roadmap | Build; §7.2 |
| 11 Deployment checklist | Build; 25 checkpoints §7.2 |
| 12 Internship/placement preparation | Career; §7.1 |
| 13 Application tracker | Career; FR-28 |
| 14 Interview preparation tracker | Career; FR-29 |
| 15 Weekly review template | Insights; FR-19, §6.2 |
| 16 Monthly review | Insights; FR-19,23 |
| 17 Post-employment development roadmap | Career; §7.3 |
| 18 Risk and contingency | §11.2 and adaptive planning |
| 19 Central dashboard | Today; FR-40–42 |
| 20 Immediately actionable Week 1 | App B |

The full master curriculum stays stable as a versioned baseline while weekly plans adapt. Employment and independent competence take precedence over completing every technology. End of proposed PRD v1.0.
