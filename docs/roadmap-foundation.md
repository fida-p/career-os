# Task 011A — Roadmap foundation

> Historical task snapshot. See [development progress](development-progress.md) for subsequent implementation, verification and deployment status.

Original status: proposed physical schema and disposable database tests. Do not deploy before GitHub Actions passes and the owner approves. FR-03–05 and FR-08 remain incomplete; AC-03 and AC-04 need end-to-end workflows.

## Identity and snapshots

- `roadmaps` is the library identity. `roadmap_versions` belongs to that identity, with positive unique version numbers and a title/description snapshot. The version starts as a draft; publication requires at least one topic and an objective for each topic, and rejects cycles. Published metadata and curriculum rows cannot be changed through ordinary DML, including late inserts. Privileged database administrators can still change schema or disable triggers.
- Hierarchy: stage → phase → module → roadmap topic. Positive sibling positions are unique. The composite foreign keys enforce ownership and version boundaries. Empty intermediate groups may exist in a draft; complete import-shape validation is deferred to 011B.
- `topics` and `learning_objectives` hold stable identities, with each objective belonging to a topic. A topic can be reused across multiple roadmaps and versions. Each topic occurs at most once per version in this initial design, so dependency references are unambiguous. Objective and topic snapshots are independently stored in `roadmap_objectives` and `roadmap_topics`; prior snapshot text, targets and rubrics do not change when catalog titles change. Explicit mapping to existing IDs is required in future imports; similar titles alone do not prove equivalence. Evidence reuse must later verify the objective and rubric, not merely the stable ID.
- Difficulty (beginner/intermediate/advanced), estimated minutes, priority (1–5, semantics to be defined with planner), and target level (0–5) are optional curriculum metadata; no actual competency is inferred. Objective rubric is optional, and a missing rubric must never be taken as evidence of mastery.
- Prerequisites reference memberships within a single version. Self-links and duplicates are rejected immediately; longer cycles may exist temporarily in a draft but block publication. Import must validate cycles before saving anything.
- `roadmap_enrollments` references a published version, with active/paused/completed/archived status, and at most one active enrollment per owner (proposed initial primary-roadmap policy). A new version uses a new enrollment, keeping the prior version reference. Status-event history and atomic activation are still to be implemented. No implicit activation or evidence transfer occurs.

## Access and future writes

All eleven public tables enable RLS, revoke default privileges, and grant only SELECT to authenticated clients with the existing owner-registry and row-ownership check. No client insert/update/delete or RPC is provided in this migration. Future atomic import and lifecycle RPCs must explicitly authenticate the owner, derive user_id from auth.uid(), validate bounded structured input and shared identity mappings, and commit the complete operation or none of it. Do not widen direct table grants as a shortcut. Test real API access and RPC authorization in a disposable environment before enabling writes. No personal curriculum is seeded.

## Testing and boundaries

`003_roadmap_foundation_security.sql` adds 75 pgTAP assertions using synthetic fixtures in a rollback transaction; it refuses a nonempty application database. Execute only in the isolated GitHub Actions database. The previous 85 assertions remain unchanged. The migration adds new objects and does not modify existing data or previous migrations. The SQL suite must be executed before claiming database verification.

Task 011B will define the bounded versioned JSON contract, preview/validation, explicit mapping, atomic import and retry semantics. Task 011C/D will implement the library UI, activation/pause/archive and version comparison. Resource/activity models, learning evidence and competency verification remain separate features. Do not mark FR-03/04/05/08 or AC-03/04 complete merely because this migration exists.
