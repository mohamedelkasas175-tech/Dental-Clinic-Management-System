# Change log

## 2026-12-29 · Initial public edition

- Published the Google Apps Script source with a generic clinic identity and an original SVG illustration.
- Included the executive overview, alert filters, stock movements, supplier records, purchase orders, equipment profiles, QR labels, maintenance history and recurring service plans.
- Added an in-memory demo that starts with fresh fictional records and generates temporary credentials for three roles.
- Included the role checks, inactivity controls, manager confirmation flow and audit history.
- Added repeatable application tests, a local HTTP integration check, stock reconciliation and optional QR read-back.
- Documented the sandbox configuration, workbook columns, data recovery and security trade-offs.

## Branches

`main` holds the reviewed public snapshot. `development` starts from the same snapshot for future work. Use a short-lived `feature/<topic>` branch for a focused change and run `npm test` before merging. Neither branch is linked to a deployment.
