# Implementation and recovery

[Home](../README.md) · [Sheet layout](SETUP.md) · [Security model](../SECURITY.md)

## Two runtimes, one set of business rules

[Code.gs](../src/Code.gs) contains the server logic. [Index.html](../src/Index.html) contains the interface, responsive styles, session timers, loaders and QR renderer. The hosted interface calls Apps Script through `google.script.run`. The local server loads the same source into a Node context with [spreadsheet doubles](../qa/mock.js). The [browser bridge](../demo/bridge.js) maps the asynchronous callbacks onto loopback HTTP requests. The local workbook, cache and properties live in one process.

The demo binds to `127.0.0.1`, accepts only its own host and origin for RPC writes, and serves a fixed set of routes. It processes trusted source code from the checkout. Keep it on the local machine and use sample records exclusively.

## Entry points

| Function | Input | Responsibility |
| --- | --- | --- |
| `doGet` | Web app request | Builds the login page with the public derivation seed and format-specific parameters |
| `clinicLogin` | Account, derived input, initial view | Applies attempt limits, records access, issues a session and may include a recent summary |
| `clinicCall` | Session, method, positional arguments | Checks the session and dispatches allowed application operations |
| `clinicVault` | Session and separate confirmation input | Verifies Manager again and returns the encrypted demonstration vault |
| `clinicLogout` | Session | Invalidates session state and records the sign-out when applicable |

Read and write maps define routine operations. Session activity, governance, stock, suppliers, service and attachments have explicit dispatch paths. The UI only accepts replies belonging to its active session. The overview and notifications use separate requests. The overview cache has a 90-second freshness bound, while navigating back to the dashboard reads the workbook again.

## Example of a stock movement

```mermaid
sequenceDiagram
    participant Desk as Staff browser
    participant API as Clinic server
    participant Ledger as Inventory Ledger
    participant Stock as Materials
    Desk->>API: Submit quantity, item version and request ID
    API->>API: Recheck session, lock, validate and check prior requests
    alt Identical completed request
        API-->>Desk: Return the recorded result
    else Outdated version
        API-->>Desk: Reload the stock card
    else Accepted change
        API->>Ledger: Write pending movement with before and after values
        API->>Stock: Apply balance and read it back
        API->>Ledger: Mark posted
        API-->>Desk: Return movement identifier and balance
    end
```

The ledger stores lot changes and the material keeps its current physical balance. A request fingerprint distinguishes a retry from different content. If a write stops halfway, reconciliation checks the recorded before and after values before completing a pending movement. A conflicting balance requires review. Server locks serialize application writes. Direct spreadsheet edits sit outside that protection.

## Other write paths

- **Purchasing** reserves an order row and contiguous item rows in a Script Properties journal keyed by request ID. The save checks the calculated columns, existing ownership and item details. It can recognise earlier completed requests.
- **Equipment service** appends versions instead of replacing the service history. The current version is checked before updating the plan.
- **Attachments** store metadata and encoded file parts in the workbook. Download checks the device reference and content integrity.
- **Governance** records the acting account, area, action, record ID and result. Spreadsheet administrators retain direct control of the underlying rows.

## Recovery practice

1. Stop new writes to the affected sandbox and record the time, code revision and affected records. Preserve the current workbook and pending operations.
2. Rehearse recovery on an isolated copy. Restore the workbook together with the matching purchase reservation journal. Treat configuration secrets as separately managed material.
3. Compare physical stock to posted movements, inspect pending entries and match each order to its items. Confirm calculated columns are preserved. Check document integrity and service references.
4. Recheck the project and workbook binding, access grants and application URL. Start fresh sessions. Verify reads first, then perform an isolated receipt and retry.
5. Reconcile writes made since the snapshot before making any replacement. Rolling back code alone leaves all workbook changes in place.

The [recovery fixture](../qa/recovery.js) exercises application-level reconciliation. It cannot restore a Google account, deployment, Drive file, permissions or credentials.

## Platform references

- [Apps Script client and server communication](https://developers.google.com/apps-script/guides/html/communication)
- [Script Properties](https://developers.google.com/apps-script/guides/properties)
- [Cache service](https://developers.google.com/apps-script/reference/cache/cache)
