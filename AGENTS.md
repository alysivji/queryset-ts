# AGENTS.md

## Project direction

Read [README.md](README.md) and [BOOTSTRAP.md](BOOTSTRAP.md) before implementation. The latter describes the proposed API and staged roadmap; examples are design targets, not claims that the features already work.

- Start with the assigned GitHub issue. If none is assigned, start with issue #1.
- Use ordinary model classes with standard ECMAScript decorators, no mandatory compiler plugins or model generation, and typed, lazy, immutable querysets.
- Keep one authoritative model metadata representation for query compilation and future schema migrations. Use Kysely for SQL and PostgreSQL initially.
- Automatic migration generation is part of the first usable release, but do not implement the migration system in the model/queryset prototype.
- Exercise difficult TypeScript inference assumptions with compiler fixtures and verify runtime behavior independently. If an API example fails, document the smallest adjustment and why.
- Keep changes scoped to the issue, follow established package conventions, and add or update tests for the behavior being implemented.
- Once the package scripts exist, run the relevant typecheck, tests and build before requesting review. Report any unrun checks and reasons.

See the roadmap for detailed acceptance criteria. Update it and the README when accepted design decisions change, and do not imply that proposed APIs already work.
