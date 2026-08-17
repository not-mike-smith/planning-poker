# planning-poker

lightweight planning poker site

See [project-plan.md](project-plan.md) for the product spec. Further docs:
[ARCHITECTURE.md](ARCHITECTURE.md), [DATA-MODEL.md](DATA-MODEL.md),
[EVENT-CONTRACT.md](EVENT-CONTRACT.md), [SECURITY-NOTES.md](SECURITY-NOTES.md),
[DEPENDENCY-POLICY.md](DEPENDENCY-POLICY.md), [RUNBOOK.md](RUNBOOK.md).

## Development

```sh
nvm use          # Node version pinned in .nvmrc
npm install
npm run build    # build all workspaces
npm run lint
npm run format   # prettier --check .
npm run typecheck
npm test
```

CDK app lives in `infra/` (`npm run synth|diff|deploy -w infra`). The admin CLI lives in
`scripts/` (`npm run cli -w scripts`) and is run locally with your own AWS credentials — it is
never deployed.
