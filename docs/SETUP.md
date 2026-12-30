# Set up a disposable Google sandbox

[Home](../README.md) · [Architecture](ARCHITECTURE.md) · [Security](../SECURITY.md)

The quickest way to evaluate the application is `node demo/server.cjs`. This guide is for a developer who also wants to evaluate the Apps Script runtime in a **separate Google project with fictional data**. The public edition expects its own workbook name, IDs and configuration. The local demo never reads or writes that workbook.

## 1. Prepare an empty workbook

Create a private spreadsheet named **Dental Operations Sandbox** and use Africa/Cairo as the spreadsheet and script time zone. Use the exact sheet names below. Put the following headers in row 1 in the specified order. Server functions use column positions, so preserve empty optional cells.

| Worksheet | Columns, left to right |
| --- | --- |
| `Equipment` | ID, Name, Category, Brand, Model, Serial number, Department, Location, Purchase date, Warranty expiry, Status, Notes, Type, Amount |
| `Users` | ID, Name, Role, Department, Phone, Email, Active, Notes |
| `Maintenance Requests` | ID, Equipment ID, Reporter, Department, Request date, Problem, Priority, Assignee, Status, Action, Completion date, Cost, Notes |
| `Setting` | Departments, Material categories, Units, Order statuses, Maintenance statuses, Priorities, Equipment statuses, User roles, Active statuses |
| `Materials` | ID, Name, Category, Unit, Current stock, Minimum, Location, Notes, Active |
| `Suppliers` | ID, Name, Contact person, Phone, Email, Address, Category, Notes, Active |
| `Purchase orders` | ID, Date, Supplier ID, Staff ID, Department, Status, Expected delivery, Notes, Total |
| `Purchase Order Items` | ID, Order ID, Material ID, Quantity, Unit price, Subtotal, Notes |

Copy fictional sample values from [demo/seed.js](../demo/seed.js). The `Setting` columns are independent option lists. Include `Active` and `Inactive` in column I, and make sure referenced IDs and dropdown values exist. Each record ID must be unique within its table.

### Reserve calculated cells

Use per-row formulas, filling down through enough empty rows for the exercise. These examples use comma-separated function arguments.

| Cell | Formula |
| --- | --- |
| `'Purchase Order Items'!F2` | `=IF(B2="","",D2*E2)` |
| `'Purchase orders'!I2` | `=IF(A2="","",SUMIF('Purchase Order Items'!B:B,A2,'Purchase Order Items'!F:F))` |

Keep other unused order inputs empty. The order writer looks for contiguous capacity and checks for formulas before reserving rows. The local test workbook simulates these slots with placeholders. It calculates displayed order totals in application code.

Four additional sheets can be created by the application as needed. `Governance` stores activity, `Inventory Ledger` stores movements, `Device Service Log` stores service versions and `Device Documents` stores file metadata and encoded parts. Leave their generated headers intact.

## 2. Prepare a dedicated Apps Script project

Use a new V8 project with access to the sample workbook. Copy [Code.gs](../src/Code.gs) and [Index.html](../src/Index.html) into files with those names. The HTML file is named `Index` in the Apps Script file dialog. Only the two files in `src/` belong in Apps Script.

The code reads configuration at startup. A missing binding is expected to stop execution. For a first installation, obtain a dedicated **owner-only** web app URL in that sandbox before testing. For example, create the owner-only deployment with a temporary placeholder page first, then replace it with these two files. Use the sandbox URL for QR destinations. Read Google's [web app guide](https://developers.google.com/apps-script/guides/web) for runtime identity and access options.

## 3. Generate fresh sandbox configuration

Use Python 3.10+ with the `cryptography` package on a trusted machine. In a terminal with the repository as the working directory, run the following command. The output directory must be new and outside the checkout.

```sh
python3 tools/provision.py release ../private-dental-config
```

The generator prompts twice for each of three distinct, 16–128 character printable ASCII passwords without spaces. Use randomly generated, disposable values. The `release` argument selects the configuration layout consumed by `src/Code.gs`. It performs no deployment. The helper produces two files for use as private settings. Never commit them.

In **Script Properties**, configure these six keys. Preserve the purchase journal across subsequent configuration changes.

| Key | Value |
| --- | --- |
| `CLINIC_PROJECT_ID` | New Apps Script project's script ID |
| `CLINIC_BOOK_ID` | ID of the new sandbox spreadsheet |
| `CLINIC_WEB_APP_URL` | Sandbox web app URL starting with `https://script.google.com/macros/s/` and ending in `/exec` |
| `CLINIC_AUTH_V2` | Entire JSON value from the matching generated file |
| `CLINIC_PEPPER_V2` | Entire text from the companion generated file |
| `CLINIC_APPROVAL` | `sandbox-v1`, set last. This is a compatibility flag, not a secret |

After configuring a new sandbox, use its test deployment with the authorized editor account. If you used a placeholder, its versioned URL will continue to show that page until you select the configured version **on that sandbox only**. Remove temporary configuration copies from the working machine once transferred and secured.

For rotation, lost passwords and rollback, use [the maintenance guide](MAINTENANCE.md).

## 4. Verify the sandbox

Check the three roles, notification links, the sample receipt and a purchase order. Sign out, reconnect and confirm the expected sample records are still present. Check one QR destination under the expected Google account. Run the [manual verification list](TESTING.md#manual-verification) before relying on any result.

| Symptom | What to check |
| --- | --- |
| Configuration error | Compare the project and workbook IDs, six property names, environment and matching configuration pair |
| Workbook mismatch | Check the exact workbook title, all eight sheet names and header rows |
| No free order rows | Check the two formula columns and whether the remaining item rows are contiguous |
| Missing form options | Check active statuses, references and the corresponding column of `Setting` |
| An older page appears from a QR label | Verify the version and URL of the sandbox web app, then regenerate the label if the URL changed |
