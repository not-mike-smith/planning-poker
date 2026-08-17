# planning-poker

lightweight planning poker site

See [project-plan.md](project-plan.md) for the product spec. Further docs:
[ARCHITECTURE.md](ARCHITECTURE.md), [DATA-MODEL.md](DATA-MODEL.md),
[EVENT-CONTRACT.md](EVENT-CONTRACT.md), [SECURITY-NOTES.md](SECURITY-NOTES.md),
[DEPENDENCY-POLICY.md](DEPENDENCY-POLICY.md), [RUNBOOK.md](RUNBOOK.md).

## Development

This is an npm workspaces monorepo (`packages/shared-types`, `backend`, `frontend`, `infra`,
`scripts`). Unless noted otherwise, run commands from the **repo root** — `npm run <script>` runs
that script in every workspace that defines it (`--workspaces --if-present`), which is almost
always what you want (it keeps `shared-types` built before anything that depends on it).

```sh
nvm use          # Node version pinned in .nvmrc
npm install
npm run build    # build all workspaces
npm run lint
npm run format   # prettier --check . (add --write to actually reformat)
npm run typecheck
npm test
```

To scope any of the above to one workspace, add `-w <workspace>`, e.g. `npm run build -w frontend`
or `npm test -w backend`.

### Frontend dev server

```sh
cd frontend
npm run dev
```

Starts Vite on `http://localhost:5173`. The app fetches `/config.json` at runtime for the
WebSocket URL to connect to — there's no local backend emulation (the backend only runs as
deployed Lambdas), so point it at a real deployed stack by creating
`frontend/public/config.json` (gitignored) with:

```json
{ "webSocketUrl": "wss://<your-api-id>.execute-api.<region>.amazonaws.com/prod" }
```

(That URL is the `WebSocketUrl` output from deploying `PlanningPokerApiStack` — see Deploy below.)

### Deploy

```sh
cd infra
npx cdk bootstrap   # one-time per AWS account/region
npx cdk deploy --all
```

Or scope to one stack, e.g. `npx cdk deploy PlanningPokerFrontendStack` after a frontend-only
change. Run `npm run build` from the repo root first if you haven't already — `cdk deploy` bundles
the Lambda handlers and the frontend's `dist/` as they currently exist on disk, it doesn't build
them for you. Full deploy/rollback/backup details: [RUNBOOK.md](RUNBOOK.md).

### Admin CLI

Lives in `scripts/`, run locally with your own AWS credentials — it is never deployed:

```sh
npm run cli -w scripts -- session create
npm run cli -w scripts -- field-type list
```

Full command reference: [RUNBOOK.md](RUNBOOK.md).
