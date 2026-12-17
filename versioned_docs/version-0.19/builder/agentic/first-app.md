---
title: "Build your first app"
sidebar_label: "Build your first app"
description: "Build and test the Rust counter, validate committed state on a local node, and prepare the React frontend."
---

# Build your first app

Complete [Set up agentic-template](setup.md) and [Check your setup](templates.md), then build the counter in that workspace. Ask your agent to explain the counter's storage, increment note, and publication/consumption flow from source before changing behavior.

## Build and test the contracts

Run from the agentic-template root after setup and context checks:

```bash
bash scripts/journey.sh contracts
```

The stage runs `cargo test -p integration --release --locked` from `project-template/integration`. Its helpers rebuild both contract packages and assert a committed MockChain transition from 0 to 1. The script sets `MIDENUP_HOME` for the build helper.

Check that `counter_test` ran and its assertion passed. For direct builds, run `miden build --release` inside each contract directory so the toolchain overrides apply. See [Test your contract](../get-started/your-first-smart-contract/test.md) for the test structure.

## Validate on a real local node

With Python, Docker Compose, Rust `1.100.1`, and rebuilt packages available:

```bash
MIDEN_ALLOW_LOCAL=1 bash scripts/journey.sh local
```

This starts a fresh public, fee-free chain with digest-pinned node `0.18.4` components and Rust client/store `0.19.1`. It uses disposable insecure fixtures, publishes and consumes the increment note, waits for both commitments, and checks:

```text
PASS committed counter value: 1
```

Each run writes `report.json`, `validator.log`, and `node.log` under `local-node-runs/<id>/`. Check `passed`, `validator_exit_code`, `node_error_count`, and `node_stopped`. The runner stops only its uniquely named Compose project and preserves state for inspection.

RPC `58291` and health `58292` bind to `127.0.0.1`. Choose unused ports with `python3 scripts/local_node.py --rpc-port 59291 --health-port 59292` if needed. The pinned project submodule has no `validate_local` target; this validator lives at the workspace root.

Wait for both ports to be free or pass the alternative port options above. Start another run with an intentionally wrong expected value to test the failure path.

```bash
python3 scripts/local_node.py --expected-count 2
```

It must return nonzero after both commitments: one increment produces 1. For another app, adapt the assertions in `examples/local-counter/`. This fee-free public flow does not validate fee-funded admission, private transport, browser signers, or account upgrades.

## Prepare the frontend

```bash
bash scripts/journey.sh artifacts
bash scripts/journey.sh frontend
```

`artifacts` copies the rebuilt packages to `frontend-template/public/packages/counter-account.masp` and `increment-note.masp`. `frontend` runs unit tests, TypeScript compilation, and a production build. Confirm the frontend loads those packages rather than stale copies.

The frontend starts without a counter address. To use the counter on Testnet, set `VITE_MIDEN_COUNTER_ADDRESS` in `frontend-template/.env.local` to a compatible public counter with `NoAuth`, `BasicWallet`, and the counter component. The browser client handles increments without a connected wallet. Start the dev server from the workspace root:

```bash
(cd frontend-template && yarn dev)
```

A local validator run does not configure the browser's network for you. Follow [Network handoff](network-handoff.md) before using a hosted counter. Check the initial count, publish and consume an increment, and confirm the updated committed count. Tests and a successful page load do not establish this browser result.

## Extend the app

Define the new state invariant and expected failures. Add MockChain assertions, adapt the real-node flow, then mirror that proven transaction flow in the UI. Follow installed SDK guidance for direct WASM calls and locking; avoid nesting hooks that already acquire the SDK lock.

Continue to [Verify your app](verify.md) or [Troubleshoot](recover.md) a failed stage.
