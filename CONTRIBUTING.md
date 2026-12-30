# Contributing

Use a short-lived branch based on the latest reviewed commit. Start with the local demo and disposable fixtures. Keep customer projects, deployment identifiers, credentials, service account files, private illustrations and screenshots out of the repository.

## Before a pull request

- Describe the operational problem and write a small test reproducing it.
- For a new RPC, add an explicit server allowlist entry or a dedicated authorization path. Check denial, expired sessions, failed writes and duplicate submissions.
- Keep positional columns and IDs stable. Explain any migration, rollback and formula changes. Test restores away from operational workbooks.
- Run `npm test`. Run `npm run test:qr` for device changes and `npm run test:provision` for authentication changes. Document anything you could not verify.
- Include a synthetic example, test results, what changed in each environment and a rollback plan. Confirm that the staged diff contains no private material.

See [maintenance](docs/MAINTENANCE.md), [testing](docs/TESTING.md) and [private reporting](SECURITY.md#reporting-concerns). Publishing this repository does not authorize a hosted deployment.
