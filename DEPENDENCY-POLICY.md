# Dependency Policy

This app has no paying customer forcing a procurement/audit process on it, but it may still get
looked at by someone who has to sign off on "what's running in the company's AWS account." This
document exists so that review is fast and every dependency has a one-line reason to exist.

## Rules

1. **Exact versions only.** Every `package.json` in this repo pins dependencies and
   devDependencies to an exact version (no `^`, `~`, or `*`). `package-lock.json` is committed
   and is the source of truth for the full transitive tree.
2. **New dependency = one-line justification in this file**, added in the same PR that introduces
   it. If you can't write the justification in one line, that's a signal to reconsider.
3. **Prefer the platform.** Before adding a package, check whether Node's standard library, the
   browser platform, or a library already in the tree covers it. (Examples already applied below:
   `node:test` instead of Jest/Vitest; hand-parsed `location.pathname` instead of
   `react-router-dom`; native `WebSocket` instead of a client library.)
4. **`npm audit` runs in CI** (see `.github/workflows/ci.yml`) and fails the build on high/critical
   advisories. Dependabot is configured to open PRs for updates but never to auto-merge — every
   version bump gets a human look, consistent with rule 1.
5. Avoid packages whose install requires network access beyond the npm registry (postinstall
   scripts that download binaries, telemetry pings, etc.) unless there's no reasonable
   alternative — flagged explicitly below if that ever happens (currently: none do).

## Current dependencies and why

| Package                                                                                                           | Where                | Why                                                                                                                                                                                |
| ----------------------------------------------------------------------------------------------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `typescript`                                                                                                      | root                 | Language. Pinned to `6.0.3`, the newest version still supported by `@typescript-eslint` (which caps at `<6.1.0`); TypeScript 7 is newer but not yet supported by our lint tooling. |
| `eslint`, `@eslint/js`, `@typescript-eslint/eslint-plugin`, `@typescript-eslint/parser`, `eslint-config-prettier` | root                 | Linting. Standard, widely-audited toolchain; `eslint-config-prettier` only turns off stylistic rules that conflict with Prettier, adds no rules of its own.                        |
| `prettier`                                                                                                        | root                 | Formatting, so style isn't a matter of opinion in review.                                                                                                                          |
| `aws-cdk-lib`, `constructs`                                                                                       | infra                | AWS's own IaC library — this _is_ the audit surface for what gets deployed, not an extra risk on top of it.                                                                        |
| `aws-cdk`                                                                                                         | infra (dev)          | CLI to synth/diff/deploy the CDK app.                                                                                                                                              |
| `tsx`                                                                                                             | infra, scripts (dev) | Runs TypeScript directly (CDK app entry point, admin CLI) without a build step. Chosen over `ts-node` for a smaller, more actively maintained dependency footprint.                |
| `react`, `react-dom`                                                                                              | frontend             | The spec requires a React frontend.                                                                                                                                                |
| `vite`, `@vitejs/plugin-react`                                                                                    | frontend (dev)       | Dev server + build. Chosen over Create React App (unmaintained) and Next.js (its SSR/routing machinery is unused — this is a static SPA hitting a WebSocket API).                  |
| `@types/node`, `@types/react`, `@types/react-dom`                                                                 | various (dev)        | Type definitions only, no runtime code shipped.                                                                                                                                    |

Dependencies expected to be added in later phases (not yet in the tree, listed here so the
rationale is visible before they land): `@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`,
`@aws-sdk/util-dynamodb`, `@aws-sdk/client-apigatewaymanagementapi` (Phase 1 — AWS's own SDK,
needed to talk to DynamoDB and push WebSocket messages from Lambda; kept off the frontend
entirely). `esbuild` may be added as a pinned devDependency if CDK's `NodejsFunction` bundling
needs it available locally rather than via Docker.

## Explicitly rejected, and why

- **`react-router-dom`** — the app has two routes (`/` and `/session/:id`); not worth the
  dependency until a third route materializes.
- **AWS AppSync / GraphQL client libraries** — heaviest dependency footprint of the realtime
  options considered, and duplicates the shared TypeScript event types in a second schema
  language (GraphQL SDL) unless codegen tooling is also added. See `ARCHITECTURE.md`.
- **Nx / Turborepo** — their value (distributed build caching, large task graphs) isn't needed at
  this repo's size; plain npm workspaces (built into npm) is sufficient.
- **Jest / Vitest** — Node's built-in `node:test` + `node:assert` cover this project's testing
  needs without adding a test-framework dependency.
