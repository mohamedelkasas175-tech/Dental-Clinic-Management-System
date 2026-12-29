# Working with the sample clinic

[Home](../README.md) · [Data model](SETUP.md) · [Verification](TESTING.md)

## Start the day

Sign in and use the executive overview to review low materials, open requests, equipment availability and monthly costs. The interface opens as soon as authentication succeeds. Placeholders show which figures are still loading. A recently generated summary may appear first. Refresh when making a decision that depends on the latest balance.

Notifications are computed from current records. Search by name or ID, filter by type and severity, and open the affected item. Each page contains up to 30 alerts. Acknowledging a message does not repair the underlying record. Update the record and refresh to see whether the alert still applies.

## From purchasing to stock on hand

1. In **Settings**, confirm the department, unit, material category and order status. Use **Users** to create staff records. Supplier maintenance is available from **Stock control**.
2. In **Inventory**, create an active material and enter its minimum and opening quantity. Existing units start in the unassigned opening balance.
3. Create a **Purchase Order** using an active staff member and supplier. Add 1–100 item lines. Review quantity multiplied by unit price and save. A request identifier ties a retry to the original order.
4. When the goods arrive, open **Stock control**, choose the material, then **Receive**. Enter quantity and batch. Add a supplier, expiry and supporting reference where applicable.
5. Review the balance, batch list and movement history. If another staff member changed the card first, reload and review their movement before submitting again.

| Operation | Effect on balance | Detail |
| --- | --- | --- |
| Receive | Adds units | A reused batch must have matching expiry and supplier details |
| Assign opening stock | Preserves total | Moves unassigned opening units into a named batch |
| Issue | Subtracts usable units | Automatic selection uses earliest expiry first, then undated stock. Expired batches are excluded |
| Count | Replaces the chosen batch quantity | Record the physical count and a reason |
| Discard | Removes units from a batch | Record a reason. The quantity cannot exceed the batch balance |

The low-stock threshold uses available units. An expired lot can leave a positive physical balance while the team still needs to reorder. A stock review alert signals that the ledger and the item need reconciliation.

## Track a device through its life cycle

- **Equipment** holds the device ID, model, serial number, department, purchase date, warranty and status. Its profile contains a locally generated QR label with a device link. A scan still requires a valid session. The demo link points back to the machine running the demo.
- **Maintenance Requests** records faults. Pick the device, reporter, priority and department. On completion, record the work performed, date and cost. A request and a scheduled visit are separate records. Record each cost once.
- **Service calendar** tracks a repeating plan. Schedule the next visit and interval in months. Complete a visit with a work description or pause the plan. Check the resulting date and history on the profile.
- **Documents** are optional. Photos accept JPEG or PNG. Invoices and warranties also accept PDF. The per-file limit is 2 MiB. Only use fictional samples in this project.
- Warranty reminders cover the next 30 days. A warranty expiring within seven days is critical. Review expired warranties separately from overdue service.

## Review access and actions

A staff record supplies form choices. Adding one does not create a login. All three login roles can manage routine records and settings. Only Manager can read **Governance** and open **Accounts**. Re-enter the Manager password to view the sample values. Use **Hide now** as soon as the check is complete.

For an uncertain save, compare the activity result, the record and the relevant history. A replay reports an earlier accepted request. A rejected operation has no new accepted result. Investigate a pending or unconfirmed operation before retrying. See [recovery](ARCHITECTURE.md#recovery-practice).
