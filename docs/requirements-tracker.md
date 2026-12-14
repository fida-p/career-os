# CareerOS Requirements Implementation Tracker

Source: `docs/product-requirements.md` (Master PRD v1.0, 14 December 2026)
Requirement IDs are stable references from the PRD. Do not duplicate the PRD here; this tracker records implementation planning only.

Priority notation from PRD §2: **E0** = essential to first usable release (v0.1); **E1** = essential to full planned product, added after v0.1; **O** = optional enhancement after demonstrated need; **F** = future/conditional.

## Functional Requirements (§4–§9)

| Req ID | Title | Release | Priority | Status | Verification |
|---|---|---|---|---|---|
| FR-01 | Private authentication for sole owner; no public signup | v0.1 Foundation | E0 | Not Started | Not Verified |
| FR-02 | Editable profile, availability, timezone, deadlines, goals, career stage | v0.1 Foundation | E0 | Not Started | Not Verified |
| FR-03 | Create, import, preview, validate, update, activate, pause, archive roadmaps | v0.1 Foundation | E0 | Not Started | Not Verified |
| FR-04 | Roadmap → stage → phase → module → topic membership; reusable topic/skill IDs | v0.1 Foundation | E0 | Not Started | Not Verified |
| FR-05 | Validate imports; duplicate IDs, missing references, prerequisite cycles | v0.1 Foundation | E0 | Not Started | Not Verified |
| FR-06 | Today and planner: create/edit/schedule/defer/complete/cancel tasks | v0.1 Foundation | E0 | Not Started | Not Verified |
| FR-07 | Topic workspace: objectives, prerequisites, resources, notes, evidence | v0.1 Foundation | E0 | Not Started | Not Verified |
| FR-08 | Prerequisite links; blocked/eligible status; explicit override | v0.1 Foundation | E0 | Not Started | Not Verified |
| FR-11 | Capture study sessions, notes, evidence with provenance and edit history | v0.1 Foundation | E0 | Not Started | Not Verified |
| FR-13 | Basic revision scheduler: one next due date, recalculate, consolidate missed | v0.1 Foundation | E0 | Not Started | Not Verified |
| FR-20 | Set weekly capacity and daily availability; validate against capacity | v0.1 Foundation | E0 | Not Started | Not Verified |
| FR-40 | Home: today's tasks, due revisions, planned vs actual, next action | v0.1 Foundation | E0 | Not Started | Not Verified |
| FR-43 | Export versioned structured records; validated restore | v0.1 Foundation | E0 | Not Started | Not Verified |
| FR-44 | Edit/archive/delete with confirmation; archive not overwrite | v0.1 Foundation | E0 | Not Started | Not Verified |
| FR-09 | Complete lifecycle progression; diagnostic skipping/re-entry | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-10 | Monthly calendar, priority backlog, conflicts, rescheduling | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-12 | Unified practice workspace: coding, mathematics, conceptual | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-14 | Flashcards, active recall, coding, mathematics, mixed exercises | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-15 | Assessments: diagnostics, quizzes, coding/math tests, exams | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-16 | Assessment rules: no pre-submission solutions, assisted marking | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-17 | Competency tracking L0–L5 with evidence | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-18 | Mistake journal: root cause, corrective action, reassessment | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-19 | Weekly and monthly evaluations, cumulative review | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-21 | Generate/assist daily/weekly/monthly planning | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-22 | Backlog management: deferred, blocked, cancelled, recovery plan | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-23 | Review analytics and habit tracking from actual records | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-24 | In-app reminders for due reviews, deadlines, follow-ups | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-42 | Source-derived learning, competency and retention analytics | v0.2 Learning Intelligence | E1 | Not Started | Not Verified |
| FR-25 | Project workspace: problem, requirements, milestones, architecture | v0.3 Career & Projects | E1 | Not Started | Not Verified |
| FR-26 | Link implementation, tests, deployment, verification, documentation | v0.3 Career & Projects | E1 | Not Started | Not Verified |
| FR-27 | Portfolio/resume/LinkedIn preparation with evidence-linked descriptions | v0.3 Career & Projects | E1 | Not Started | Not Verified |
| FR-28 | Application tracker: company, role, JD, skills, status, follow-up | v0.3 Career & Projects | E1 | Not Started | Not Verified |
| FR-29 | Interview workspace: aptitude, DSA, Python/SQL, mock interviews | v0.3 Career & Projects | E1 | Not Started | Not Verified |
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


## Non-Functional Requirements (§10.3)

| Req ID | Title | Release | Priority | Status | Verification |
|---|---|---|---|---|---|
| NFR-01 | Security: owner-only access, RLS, least privilege, no public registration | v0.1 Foundation | — | Not Started | Not Verified |
| NFR-02 | Privacy: minimize stored personal data, no secrets in logs/AI | v0.1 Foundation | — | Not Started | Not Verified |
| NFR-03 | Reliability: committed records not lost, failed writes reported | v0.1 Foundation | — | Not Started | Not Verified |
| NFR-04 | Performance: Today usable within 3s, local feedback within 300ms | v0.1 Foundation | — | Not Started | Not Verified |
| NFR-05 | Responsive/accessibility: 360px to desktop, WCAG 2.2 AA | v0.1 Foundation | — | Not Started | Not Verified |
| NFR-06 | Maintainability: feature modules, type safety, no duplicate truth | v0.1 Foundation | — | Not Started | Not Verified |
| NFR-07 | Cost control: target ₹0 recurring, usage guards, no silent paid | v0.1 Foundation | — | Not Started | Not Verified |
| NFR-08 | Backup/recovery: weekly independent exports, documented restore | v0.1 Foundation | — | Not Started | Not Verified |
| NFR-09 | Observability: actionable errors, job-run states, manual retry | v0.1 Foundation | — | Not Started | Not Verified |
| NFR-10 | Product quality: real data, explicit states, no fictional metrics | v0.1 Foundation | — | Not Started | Not Verified |

## Summary

| Category | Count | Not Started | Verification Pending |
|---|---|---|---|
| Functional Requirements (FR-01 to FR-44) | 44 | 44 | 0 |
| Non-Functional Requirements (NFR-01 to NFR-10) | 10 | 10 | 0 |
| **Total** | **54** | **54** | **0** |

**Implementation status basis:** All features are marked "Not Started" because Task 002 established only the initialized application scaffold (React, TypeScript, Vite, ESLint). No CareerOS application features have been implemented yet. No implementation evidence exists to justify any other status.

**Release assignments:** Taken directly from PRD §2 (release strategy table) and the priority column in §§4–9. No assignments were invented.
