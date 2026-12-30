![Dental Clinic Management System. Inventory, purchasing, equipment and maintenance.](docs/cover.svg)

# Dental Clinic Management System

A dental team can use this application to decide what to reorder, find a device's service history and trace a stock adjustment back to the person who recorded it. The application runs on **Google Apps Script and Google Sheets**. A local Node.js demo runs the same interface and business logic against an in-memory workbook.

[Run the demo](#run-the-demo) · [Workflow guide](docs/WORKFLOWS.md) · [Architecture](docs/ARCHITECTURE.md) · [Workbook setup](docs/SETUP.md) · [Tests](docs/TESTING.md) · [Security](SECURITY.md) · [Account recovery](docs/MAINTENANCE.md) · [Contributing](CONTRIBUTING.md)

> [!IMPORTANT]
> This public edition uses fictional records. Keep patient information, personal documents, real staff credentials and operational backups out of the demo. The project focuses on clinic operations. Scheduling patient appointments, clinical charts and billing are outside its scope.

## Choose a starting point

| Goal | First step |
| --- | --- |
| Try the app without Google | Run the local demo below |
| Maintain a sandbox | Follow the [operator guide](docs/MAINTENANCE.md) |
| Investigate a login problem | Check the [template contract](docs/MAINTENANCE.md#rendering-contract) before changing any settings |
| Verify a change | Run the [test suites](docs/TESTING.md) with generated data |

## Run the demo

Use Node.js 22 or newer. The demo uses built-in modules and needs no package installation or Google account.

```sh
git clone https://github.com/mohamedelkasas175-tech/Dental-Clinic-Management-System.git
cd Dental-Clinic-Management-System
node demo/server.cjs
```

1. Open the local URL printed in your terminal. The port changes on each run.
2. Sign in with one of the three temporary logins printed alongside it. Start with `Manager` to see the full menu.
3. Try the walkthrough below. Use **Sign out** to change roles. All tabs on this process share the same sample data.
4. Press **Ctrl+C** to discard the workbook and passwords. Start again to reset the demo.

### Try a stock receipt in two minutes

The demo starts with **five boxes of nitrile gloves** and a minimum of **five**. Open the dashboard notifications to find the low-stock alert. Then open **Stock control → Nitrile gloves → Open → Receive**. Enter `LOT-101` as the batch and `2` as the quantity. Save once and refresh the dashboard.

The card should show **seven boxes**, with two in the new batch. The low-stock alert for gloves should clear. **Manager → Governance** shows the recorded operation. Creating a purchase order alone leaves the physical balance unchanged.

## What the team can do

| Area | Typical task | Check the result |
| --- | --- | --- |
| Executive dashboard | Review low stock, equipment availability and recent spending | Open a notification and inspect the relevant record |
| Inventory | Receive, issue, count, discard or assign opening stock to a lot | Compare the lot balances with the movement history |
| Purchasing | Choose an active supplier, staff member and materials | Review item quantities, prices and the calculated order total |
| Equipment | Register a device and generate its QR label locally | Open the device profile after signing in |
| Maintenance | Report a fault, schedule service and log the work and cost | Check service history, upcoming visits and warranty dates |
| Documents | Optionally attach a photo, invoice or warranty file | Reopen it from the correct device |
| Staff and settings | Maintain staff records and dropdown values | Check the options on the next form |
| Governance | Review activity by account, action and result | Verify that operational accounts cannot open this view |

## Roles

| Capability | Manager | Reception | Secretary |
| --- | :---: | :---: | :---: |
| Dashboard, notifications and operations | Yes | Yes | Yes |
| Staff directory and operational settings | Yes | Yes | Yes |
| Read the activity log | Yes | No | No |
| Reveal demo account passwords after reauthentication | Yes | No | No |

The staff directory and sign-in accounts are separate. The demo intentionally illustrates a recoverable password vault. Review the [security trade-offs](SECURITY.md) before adapting this design.

## How the pieces fit

```mermaid
flowchart LR
    UI["Browser · Index.html"] -->|Google Apps Script| API["Code.gs"]
    UI -->|Local demo| Bridge["Loopback adapter"]
    Bridge --> API
    API --> Auth["Sessions and permissions"]
    Auth --> Ops["Inventory, purchasing and service"]
    Ops --> Store["Sheets or in-memory workbook"]
    Ops --> Audit["Activity log"]
```

| Directory | Contents |
| --- | --- |
| [src](src) | Apps Script backend and responsive HTML, CSS and JavaScript interface |
| [demo](demo) | Local HTTP adapter, sample records and per-run accounts |
| [qa](qa) | Spreadsheet doubles, regression suites, transport checks and QR read-back |
| [tools](tools) | Optional offline configuration generator for a separate sandbox |
| [docs](docs) | Business workflows, data model, setup, verification and recovery |

## Verify a checkout

```sh
npm test
```

The reference check flags common private exports and broken relative documentation links. A separate compatibility test renders the sign-in template with and without comments and exercises three synthetic accounts. The main run checks **1,081 assertions**. The same command also exercises **36 stock reconciliation rounds** and the **three demo roles** through the local transport. Optional QR read-back covers 61 labels with additional system dependencies. See [how results are counted](docs/TESTING.md).

Run `npm run test:provision` with Python 3.10+ and the `cryptography` package to check a full rotation against the application. No real accounts are required.

For a private, disposable Google environment, follow [the sandbox setup](docs/SETUP.md). This repository has no automatic deployment path. The [change log](CHANGELOG.md) tracks the public edition.

## Credits

Maintained by [Mohamed Elkasas](https://github.com/mohamedelkasas175-tech). The embedded QR encoder is adapted from Kazuhiko Arase's QRCode for JavaScript. Its MIT notice is preserved in [Index.html](src/Index.html). No project-wide license is included.
