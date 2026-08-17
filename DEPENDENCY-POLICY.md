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

| Package                                                                                                           | Where                | Why                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `typescript`                                                                                                      | root                 | Language. Pinned to `6.0.3`, the newest version still supported by `@typescript-eslint` (which caps at `<6.1.0`); TypeScript 7 is newer but not yet supported by our lint tooling.                                                                                                                    |
| `eslint`, `@eslint/js`, `@typescript-eslint/eslint-plugin`, `@typescript-eslint/parser`, `eslint-config-prettier` | root                 | Linting. Standard, widely-audited toolchain; `eslint-config-prettier` only turns off stylistic rules that conflict with Prettier, adds no rules of its own.                                                                                                                                           |
| `prettier`                                                                                                        | root                 | Formatting, so style isn't a matter of opinion in review.                                                                                                                                                                                                                                             |
| `aws-cdk-lib`, `constructs`                                                                                       | infra                | AWS's own IaC library — this _is_ the audit surface for what gets deployed, not an extra risk on top of it.                                                                                                                                                                                           |
| `aws-cdk`                                                                                                         | infra (dev)          | CLI to synth/diff/deploy the CDK app.                                                                                                                                                                                                                                                                 |
| `esbuild`                                                                                                         | infra (dev)          | Used by CDK's `NodejsFunction` to bundle each Lambda handler. Bundled with `externalModules: []` so our exact pinned `@aws-sdk/*` versions ship in the deployed artifact rather than whatever version the Lambda runtime happens to provide.                                                          |
| `tsx`                                                                                                             | infra, scripts (dev) | Runs TypeScript directly (CDK app entry point, admin CLI) without a build step. Chosen over `ts-node` for a smaller, more actively maintained dependency footprint.                                                                                                                                   |
| `react`, `react-dom`                                                                                              | frontend             | The spec requires a React frontend.                                                                                                                                                                                                                                                                   |
| `vite`, `@vitejs/plugin-react`                                                                                    | frontend (dev)       | Dev server + build. Chosen over Create React App (unmaintained) and Next.js (its SSR/routing machinery is unused — this is a static SPA hitting a WebSocket API).                                                                                                                                     |
| `@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`                                                               | backend, scripts     | AWS's own SDK — DynamoDB reads/writes from the Lambda handlers and the admin CLI.                                                                                                                                                                                                                     |
| `@aws-sdk/client-apigatewaymanagementapi`                                                                         | backend              | AWS's own SDK — pushes WebSocket messages to connected clients from Lambda (`PostToConnection`).                                                                                                                                                                                                      |
| `@types/node`, `@types/react`, `@types/react-dom`, `@types/aws-lambda`                                            | various (dev)        | Type definitions only, no runtime code shipped. `@types/aws-lambda` types the WebSocket Lambda event/result shapes.                                                                                                                                                                                   |
| `tailwindcss`, `@tailwindcss/vite`                                                                                | frontend (dev)       | CSS framework + its Vite plugin. Build-time only — compiles to a static stylesheet, ships no JS runtime to the browser.                                                                                                                                                                               |
| `shadcn`                                                                                                          | frontend (dev)       | A CLI, not a UI library: `npx shadcn add <component>` copies component source (`frontend/src/components/ui/`) directly into this repo. The generated code is ours to read, edit, and audit like any other file — nothing opaque runs from `node_modules` at request time. Not shipped to the browser. |
| `radix-ui`                                                                                                        | frontend             | Accessible, unstyled component primitives (Select, Label, Separator, the `Slot` used by `Button`'s `asChild`) that the generated `components/ui/*` files build on. One consolidated package rather than one `@radix-ui/react-*` per primitive.                                                        |
| `class-variance-authority`, `clsx`, `tailwind-merge`                                                              | frontend             | Small, focused helpers the generated components use to compose variant class names (`frontend/src/lib/utils.ts#cn`) — no CSS-in-JS runtime, just string concatenation.                                                                                                                                |
| `lucide-react`                                                                                                    | frontend             | Icon set used by the generated components (chevrons, close/plus icons in `TicketQueue.tsx`). Tree-shakeable — only the icons actually imported end up in the bundle.                                                                                                                                  |
| `tw-animate-css`                                                                                                  | frontend             | Tailwind v4 CSS-only animation utilities (open/close fade+zoom transitions on `Select`'s dropdown, etc.) — no JS, just utility classes.                                                                                                                                                               |

No dependency was needed for the WebSocket transport itself beyond the SDK packages above: the
frontend uses the native browser `WebSocket` API (reconnect/backoff hand-rolled in
`frontend/src/lib/useSessionSocket.ts`), and connection bookkeeping is plain DynamoDB items (see
DATA-MODEL.md) rather than a separate connection-management library.

### Why shadcn/ui over a conventional component library

Chakra UI, Mantine, and MUI were considered for the UI refresh and rejected: all three are
consumed as an opaque `node_modules` package (you audit a version number, not the component
logic itself), and MUI/Chakra additionally ship a CSS-in-JS runtime (`@emotion/*` or equivalent)
that adds both bundle weight and a class of bugs (style injection order, SSR hydration mismatches)
this app has no need to take on. shadcn/ui's model is different: its CLI generates plain
React+Tailwind component source straight into this repo (`frontend/src/components/ui/`), built on
`radix-ui`'s accessible primitives. The result reads and reviews like any other file in this
codebase — there's no version of `Button.tsx` sitting in `node_modules` that this document has to
describe from the outside. Trade-off: component updates are a manual re-run of `npx shadcn add`,
not a `package.json` version bump, so the generated files are ours to maintain going forward.

## Explicitly rejected, and why

- **`react-router-dom`** — the app has two routes (`/` and `/session/:id`); not worth the
  dependency until a third route materializes.
- **AWS AppSync / GraphQL client libraries** — heaviest dependency footprint of the realtime
  options considered, and duplicates the shared TypeScript event types in a second schema
  language (GraphQL SDL) unless codegen tooling is also added.
- **API Gateway WebSocket L2 CDK constructs (`@aws-cdk/aws-apigatewayv2-integrations-alpha` etc.)**
  — would pull in alpha-versioned CDK packages. `infra/lib/api-stack.ts` builds the WebSocket API
  from `aws-cdk-lib`'s stable L1 `Cfn*` constructs instead, keeping the entire CDK dependency
  surface to the one pinned `aws-cdk-lib` version.
- **Nx / Turborepo** — their value (distributed build caching, large task graphs) isn't needed at
  this repo's size; plain npm workspaces (built into npm) is sufficient.
- **Jest / Vitest** — Node's built-in `node:test` + `node:assert` cover this project's testing
  needs without adding a test-framework dependency.
