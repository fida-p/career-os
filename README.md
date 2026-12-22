# CareerOS

CareerOS — Universal Adaptive Learning and Career Management System

## Product

CareerOS is a genuine personal-use engineering project developed to support the transition from a Computer Science Engineering student to an industry professional. It is a private, single-user application for adaptive learning and career management, designed for lifelong learning and professional development. It follows a roadmap-independent architecture, allowing features to evolve based on approved product requirements rather than a fixed delivery schedule.

## Purpose

- Real personal motivation: built to support lifelong learning, placement preparation, and professional growth
- Evidence-based learning: record actual sessions, notes, recall and supporting evidence; evidence-linked competency self-assessment
- Learning and revision: spaced repetition and capacity-aware planning; mistake tracking and rule-based planning suggestions
- Maintainable software engineering: strict TypeScript, business logic separate from UI, no unnecessary abstractions
- Privacy-first, single-user architecture: owner-only access, no public registration, no personal data shared
- Human-directed, AI-assisted development: AI proposes, human approves all material changes
- Zero-cost infrastructure goals: target ₹0 recurring service cost wherever feasible

## Technology Stack

- React 19
- TypeScript
- Vite
- ESLint
- Supabase Auth, PostgreSQL and PostgREST

## Installation

```bash
npm ci
```

Use Node 24. Read [deployment and configuration](docs/deployment.md) for the required database migrations, owner provisioning and two public build variables. The app stays locked without a configured Supabase project. For tests without credentials use [the disposable database runner](docs/local-db-tests.md).

## Development Commands

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite development server with HMR |
| `npm run build` | Type-check and production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Strict TypeScript checks |
| `npm test` | Node business rule and contract tests |
| `npm run test:db` | Disposable PostgreSQL, pgTAP, HTTP, concurrency and recovery |
| `npm run test:browser` | Production bundle in Chromium against disposable PostgREST |
| `npm run preview` | Preview the production build locally |

## Current Implementation Status

The v0.1 owner-only React workspace uses Supabase Auth and PostgreSQL with row-level security. Roadmap versioning, study planning, learning sessions and notes, revision, course tracking and signed backup/recovery are implemented. This additive review candidate adds assessment attempts, evidence-linked competency self-assessment, mistake history, period insights, portfolio milestones, applications and interview practice. The original v0.1 deployment remains unchanged. The free, private completion candidate also adds capacity-aware recovery scheduling, objective evidence and learning-stage history, weighted course coverage, a local practice lab, numeric assessments, credential and job-readiness evidence, portfolio artifacts, and a deterministic mentor without an AI API. See [final release guide](docs/final-release.md) for verification, scope and safe rollout. Independent certification, general-purpose code execution and external integrations are not included.

The reviewed v0.1 database and frontend deployment are recorded in [development progress](docs/development-progress.md). Hosted owner login, refresh, cross-device persistence and protected export still require acceptance. The initial deployment procedure is historical: do not repeat the original database push or Pages publication. Follow [post-hosting checks](docs/finish-v01.md#3-after-hosting-verified) for the existing workspace.

If a change to study availability makes today's plan exceed its daily or weekly limit, Today directs the owner to review the saved plan rather than recommending conflicting scheduled work. Actual study can still be logged; no task or elapsed-time record is automatically changed.

### First workflow

1. In **Settings**, save a timezone and configure weekly and daily minutes.
2. In **Plan → Roadmaps**, import v1 JSON or start from a blank template. Inspect mappings and criteria before confirming. Save a private copy with the request ID for safe retries. Open the published version to activate it separately.
3. In **Plan**, schedule a task with a topic. Use **Learn → Courses** to add a provider, course, enrollment and activities. Map individual activities before scheduling them.
4. In **Today**, open the task and log actual minutes, notes and evidence. Choose completion explicitly. Check the resulting **Review** item and record recall. Completion does not verify competency.
5. Download and validate a backup in **Settings**. Read [recovery instructions](docs/recovery.md) for secure key storage and restore prerequisites.

## Product Documentation

- [Master Product Requirements Document](docs/product-requirements.md) — foundational product requirements (v1.0, 14 December 2026)
- [Course and Certification Requirements Extension](docs/course-requirements-extension.md) — additional learning management scope and acceptance criteria
- [Information Architecture](docs/information-architecture.md) — sitemap, routes, workflows and traceability
- [Requirements Implementation Tracker](docs/requirements-tracker.md) — requirement IDs, release assignments, priorities, implementation and verification status
- [Development Progress](docs/development-progress.md) — task completion log and pending decisions

## Planned Development Phases

Development is guided by the approved Master PRD. Planned phases are tracked in `docs/development-progress.md` as work progresses.

No planned features should be represented as implemented.
