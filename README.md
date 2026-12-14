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

## Installation

```bash
npm install
```

## Development Commands

| Command | Description |
|---|---|
| `npm run dev` | Start the Vite development server with HMR |
| `npm run build` | Type-check and production build |
| `npm run lint` | Run ESLint |
| `npm run preview` | Preview the production build locally |

## Current Implementation Status

The project is under active development. It currently contains only the initialized application scaffold (React, TypeScript, Vite, ESLint). No CareerOS application features or dashboard UI have been implemented yet.

## Product Documentation

- [Master Product Requirements Document](docs/product-requirements.md) — foundational product requirements (v1.0, 14 December 2026)
- [Course and Certification Requirements Extension](docs/course-requirements-extension.md) — additional learning management scope and acceptance criteria
- [Information Architecture](docs/information-architecture.md) — sitemap, routes, workflows and traceability
- [Requirements Implementation Tracker](docs/requirements-tracker.md) — requirement IDs, release assignments, priorities, implementation and verification status
- [Development Progress](docs/development-progress.md) — task completion log and pending decisions

## Planned Development Phases

Development is guided by the approved Master PRD. Planned phases are tracked in `docs/development-progress.md` as work progresses.

No planned features should be represented as implemented.
