# Verification guide

[Home](../README.md) · [Sample workflows](WORKFLOWS.md) · [Architecture](ARCHITECTURE.md)

## Reproduce the checks

Run the commands below in the repository root using Node.js 22 or newer. No Google credentials or network services are needed. The demo test opens a temporary loopback port and closes it on completion.

```sh
npm test
```

The optional `npm run test:provision` command requires Python 3.10+, the cryptography package and Node.js. It checks invalid inputs, restrictive file creation, cleanup after interrupted writes, new session scope and a complete Manager rotation against the browser and server code. Only generated fixtures are passed through a local pipe. Never use private configuration with these tests.

To isolate a failure, run one suite at a time.

| Command | Expected result |
| --- | --- |
| `node qa/reference.cjs` | Public distribution and relative documentation link checks |
| `node qa/auth-template.cjs` | Template transformation and compatibility tests for all three roles |
| `node qa/run.cjs` | 1,081 assertions across application, browser logic and configuration suites |
| `node qa/repeat.cjs` | 36 accepted movements, 72 stale writes rejected, 36 retries recognised, 36 ledger rows |
| `node qa/demo.cjs` | Manager, Reception and Secretary complete the local transport checks |

The test runner prints intermediate counts as some suites progress. Use the final total once. The two supplementary runs are separate from the 1,081 assertions.

### What each check covers

| Area | Evidence |
| --- | --- |
| Equipment and maintenance | [Profile and QR references](../qa/verify.js), [service history and caching](../qa/extra.js), [optional files and input checks](../qa/more.js) |
| Inventory and suppliers | [Ledger operations](../qa/stocktests.js), [suppliers and batches](../qa/deep.js), [interface interactions](../qa/uitest.js) |
| Scale | [Synthetic workload](../qa/perf.js) of 300 materials and 6,000 movements |
| Login and roles | [Access checks](../qa/controls.js), [configuration and attempt limits](../qa/auth-v2.js), [vault masking](../qa/privacy.js) |
| Session lifecycle | [Workflow boundaries](../qa/scenarios.js), [simulated clock](../qa/screen.js), [account switching](../qa/switch.js) |
| Rendering | [Frame sizing](../qa/fit.js), [progressive login](../qa/login-speed.js), [dashboard states](../qa/dashboard-ui.js) |
| Recovery | [Session and cache isolation](../qa/isolation.js), [synthetic restore](../qa/recovery.js), [configuration binding](../qa/binding.js) |

The repeat scenario begins at 5 units. Three staff views read the same version. One submits first, the others must refresh and the accepted request can be replayed safely. After 36 rounds each view must report 9.5 units. This simulates ordered changes with stale views.

The local transport test starts the server, loads the page and browser bridge, uses Web Crypto, and exercises sign-in, dashboard, notifications, a maintenance update, a purchase order, a stock receipt, account viewing, role checks and logout. It uses a JavaScript context rather than a physical screen.

## Optional QR read-back

Use a 64-bit Linux environment with Python 3, NumPy and `libzbar.so.0` available. Run `npm run test:qr` or `python3 qa/qr.py`. The decoder reads 61 distinct generated QR matrices and checks their exact synthetic URLs without visiting them. All 61 passed in the reference run.

## Manual verification

- On desktop and a physical phone, check the login keyboard, menu, tables, form controls, loading states, reduced motion and the smallest intended screen width.
- Sign in as each role. Confirm that only Manager sees Governance and Accounts. Confirm the vault relocks when hidden and after 30 seconds.
- Follow the [receipt example](../README.md#try-a-stock-receipt-in-two-minutes). Compare the card and the refreshed alert count, then try a stale second tab.
- Create a purchase order. Check its header, item rows and formulas. Confirm physical stock stays unchanged until receipt.
- Schedule and complete a service visit without attachments. Check the new due date and the cost in the device history.
- Print a QR label for a disposable Google sandbox and check the destination on an authorized phone. A local loopback QR cannot route a phone to a laptop.
- Check session expiry, sign-out and sign-in after an idle interval. Rehearse recovery on a separate copy and reconcile any pending operations.

The automated checks do not constitute a penetration test, a live restore, a clinical compliance assessment, a physical-device test or a production capacity benchmark.
