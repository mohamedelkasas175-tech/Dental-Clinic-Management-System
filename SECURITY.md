# Security model

[Home](README.md) · [Sandbox configuration](docs/SETUP.md) · [Test scope](docs/TESTING.md)

Use this project with disposable records. No patient data, usable deployment addresses, account files or production secrets belong in this repository. The local demo generates temporary passwords and prints them on the machine running it. Keep the terminal private. Stop the process when finished and never expose its port to a network.

## Access boundaries

- **Application roles.** Manager, Reception and Secretary share operational rights, including the staff directory and operational settings. The server separately gates the activity log and vault to Manager. Staff records are independent of sign-in identities.
- **Google access.** Workbook and script editors operate outside the application's role checks. Treat editors as trusted administrators. Script Properties keep values out of source history but share the project's administrative boundary.
- **Sessions.** The server checks a one-hour inactivity limit and a four-hour absolute lifetime. User activity updates the idle timer. Background reads do not extend it. Cache eviction can require earlier sign-in. Locking discards unsaved form values.
- **Attempt limits.** Seven consecutive failed checks inside the rolling window block further attempts for ten minutes from the last counted failure. The counter is stored in project properties. A successful check clears the corresponding counter.

## Password handling and its trade-off

The browser derives a value using PBKDF2-HMAC-SHA256 with 600,000 iterations. The salt includes a randomly generated environment seed, the normalized account name and the purpose. The server compares a keyed HMAC with its configured verifier. Treat the derived input as a reusable credential. Use HTTPS for hosted traffic. Never record passwords, derived values or tokens in logs.

The account view demonstrates an explicit **recoverable password** design. Manager confirms a separate viewing operation. An encrypted AES-256-GCM payload is unlocked in the browser using a separate salt and a 1,000,000-iteration derivation. Display ends after 30 seconds, on hiding the document, on loss of focus after reveal, or when the session ends. The confirmation event is audited.

Existing `bound-v1` fixtures have a separate compatibility path for their original vault envelope. Newly generated settings always use the current v2 format. Configuration and template mismatches stop page construction. The [operator guide](docs/MAINTENANCE.md) explains rotation and why a staff directory edit never changes a login.

Anyone controlling a Manager account and its password can view all three passwords. Visibility timers cannot prevent screenshots. For independent users, prefer a reset-based workflow or managed identity and remove the recoverable vault before handling sensitive data. See the [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

## Rotation and files

Create a fresh pair of settings for each environment. During planned rotation, pause writes and replace both values together using a trusted administrative channel. A fresh seed changes the session namespace. Verify every role and remove obsolete copies securely. Keep workbook snapshots, property backups and access material out of Git.

The attachment workflow checks file size, type, extension and basic file signatures. The checksum is an integrity check. There is no malware scanner. Keep real personal documents out of evaluation environments.

## Reporting concerns

Use a private channel with the repository owner. If GitHub private vulnerability reporting is enabled, use that option. Avoid public issue descriptions containing credentials, operational data, private URLs, raw logs or exploit details. Provide the affected revision, component and a minimal description using synthetic data.
