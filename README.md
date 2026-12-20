# CareerOS

CareerOS — Universal Adaptive Learning and Career Management System

## Product

CareerOS is a genuine personal-use engineering project developed to support the transition from a Computer Science Engineering student to an industry professional. It is a private, single-user application for adaptive learning and career management, designed for lifelong learning and professional development. It follows a roadmap-independent architecture, allowing features to evolve based on approved product requirements rather than a fixed delivery schedule.

## Purpose

- Real personal motivation: built to support lifelong learning, placement preparation, and professional growth
- Evidence-based competency: track actual learning, verified assessments, and demonstrated ability
- Adaptive learning and revision: spaced repetition, mistake tracking, and capacity-aware planning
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

The owner-only React workspace uses Supabase Auth and PostgreSQL with row-level security. See [development progress](docs/development-progress.md) for the current scope, verification evidence and open release gates.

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
