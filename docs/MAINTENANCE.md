# Maintenance and account recovery

[Home](../README.md) · [Setup](SETUP.md) · [Testing](TESTING.md) · [Security](../SECURITY.md)

This repository is a reference application. Use the local demo or an isolated Google project with fictional data. Nothing here updates an external deployment.

## Choose the right operation

| Symptom | Start here | Expected outcome |
| --- | --- | --- |
| Lost a local demo password | Stop the demo process and restart it | A fresh, disposable workbook and fresh credentials |
| Staff member forgot a sandbox password | Manager opens Accounts and confirms their own password privately | Temporary display of the current three values |
| Manager forgot the password | Check the authorized custodian's current private record, then use full reprovisioning if unavailable | A new approved set of credentials |
| Every role failed after a template change | Check the deployment, the two source files and the rendering contract below | Resolve a common configuration fault before rotating any credential |
| Temporary lockout | Wait for the ten-minute window to expire after the last counted rejection | A normal sign-in becomes eligible again |
| Staff record was edited | Review the Users sheet and dropdowns | Directory edits leave sign-in accounts unchanged |

Only an authorized project administrator should replace authentication settings. This application does not offer a forgotten-password link. A previous configuration pair can restore the old login behavior, but cannot tell you a forgotten password.

## Reprovision an isolated installation

1. Schedule a maintenance window, pause changes, and retain a protected, matched backup of both old settings. Record the current version, execution identity and access settings separately. Never post those values here.
2. Establish **all three** passwords. To rotate just Manager, enter a new Manager password and the two known, unchanged staff passwords. If another password is unknown, get approval to replace that one too. The tool builds a single encrypted vault for all three accounts.
3. Use a trusted terminal with Python 3.10+ and the cryptography package. Enter three different passwords, each 16–128 printable ASCII characters with no spaces. Use a private local destination outside this checkout. On Windows, protect that directory with the operating system's access controls.

```sh
python -m pip install cryptography
python tools/provision.py release ../private-clinic-config
```

4. Transfer the two file **contents** to the matching keys under **Project Settings → Script Properties** in the intended sandbox. Use `CLINIC_AUTH_V2` and `CLINIC_PEPPER_V2` together. Keep the existing binding, approval flag, attempt counters and purchase reservations intact. Save the pair together while traffic is paused. The separate `test` prefix is for a different adapter. The public source consumes `release`.
5. Open a fresh page after any cooldown. Verify Manager sign-in, dashboard load, reauthentication, correct masking, sign-out and both operational roles. Ordinary accounts must have no access to Accounts or Governance. The new seed changes the session namespace. A configuration-only rotation takes effect on subsequent executions.
6. If verification fails, pause and check for a mixed pair, stale page or wrong environment. Restore both prior settings only if authorized and uncompromised. Reverting a seed may also restore access for still-cached sessions. A rollback to a forgotten password still requires recovery. Protect the updated handoff record and remove temporary copies.

No configuration step above needs a write to the Users worksheet. Never delete all Script Properties to reset sign-in.

## Rendering contract

The server accepts newly provisioned v2 records and a compatibility format identified by `bound-v1`. New installations use v2. The web page receives public derivation parameters only. A compatible record carries distinct public salt values for the three roles and its own vault format. The browser uses the server's format flag during authorized unlock.

A comment may disappear while an HTML host processes a template. The declaration for `accountSalts` and the public seed placeholder must each appear exactly once. An absent or duplicate slot stops page construction. Run `node qa/auth-template.cjs` after changing either source file. The test compares raw and comment-stripped templates and exercises a generated compatibility record. Run `npm run test:provision` to cross-check Python output against both JavaScript layers.

## Change review

| Area | Client entry | Server boundary | Primary regression |
| --- | --- | --- | --- |
| Sign-in | deriveCredential | accessPage_, verify_, clinicLogin | auth-template.cjs, auth-v2.js |
| Sessions | startClinicSession, lockClinic | actor_, clinicLogout | scenarios.js, switch.js |
| Roles | governanceView, vaultView | clinicCall, clinicVault | privacy.js, controls.js |
| Dashboard | loadDashboardStats, execRender | getExecutiveOverview_, clinicExecCompute_ | dashboard-ui.js, login-speed.js |
| Receiving | openStockCard | stockChanges_, stockPost_ | stocktests.js, repeat.cjs |
| Orders | savePurchaseOrderForm | savePurchaseOrderCore_ | recovery.js, demo.cjs |
| Devices | deviceQR, showEquipmentDetail | assetProfile_, assetChange_ | deep.js, qr.py |

1. Reproduce with fictional input. Add a failing assertion covering the behavior.
2. Change the smallest relevant client, server and schema components together. Check server authorization on every new operation.
3. Run the test commands in [the verification guide](TESTING.md). Separately exercise the hosted renderer and real phone layout on an authorized sandbox.
4. Record the accepted version and rollback path. Code rollback, data restoration and credential rollback are distinct decisions.

## Restore checks

Keep protected copies of source and manifest, configuration including purchase reservations, workbook contents with formulas, deployment metadata and access settings. Rehearse in another restricted project with a different workbook. Check row identifiers, pending order reservations, calculated cells, usable inventory, service versions, document parts and audit entries. A workbook copy alone does not establish a complete recovery. If a write was interrupted, reconcile the recorded request before making another one.

[Properties](https://developers.google.com/apps-script/guides/properties) · [Deployments](https://developers.google.com/apps-script/concepts/deployments) · [Web apps](https://developers.google.com/apps-script/guides/web)
