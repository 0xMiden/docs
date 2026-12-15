---
sidebar_position: 1
title: "Imports & Dependencies"
description: "Choose compatible Rust and Web packages, check the Testnet CLI and migrate a v0.18.3 node and validator."
---

# Imports & dependencies

| Component | v0.18 application | v0.19 target |
| --- | --- | --- |
| [Rust client, CLI, SQLite store and client proto](https://github.com/0xMiden/rust-sdk/releases/tag/v0.19.1) | 0.18.2 | 0.19.1 |
| [Web SDK, React SDK and wallet adapters](https://github.com/0xMiden/web-sdk/releases/tag/v0.19.1) | 0.18.2 | 0.19.1 |
| [Protocol, standards and transaction crates](https://github.com/0xMiden/protocol/releases/tag/v0.19.0) | 0.18.0 | 0.19.0 |
| [Node, validator and `miden-node-proto-build`](https://github.com/0xMiden/node/releases/tag/v0.18.4) | 0.18.3 | 0.18.4 |

[Rust client v0.19.0](https://github.com/0xMiden/rust-sdk/releases/tag/v0.19.0) and [Web SDK v0.19.0](https://github.com/0xMiden/web-sdk/releases/tag/v0.19.0) are the first releases that follow the Testnet quorum change. The [Web SDK v0.19.1](https://github.com/0xMiden/web-sdk/blob/v0.19.1/Cargo.toml) pins Rust client v0.19.1 and fixes [missing key lookups](./03-account-changes.md#handle-a-missing-key) and [IndexedDB note writes](./04-note-changes.md#check-browser-note-queries). If you use Vite 7 or 8, `@miden-sdk/vite-plugin` v0.19 accepts both as peer dependencies.

Rust client v0.19.1 fixes `GrpcClient::get_status_unversioned` on `wasm32` and updates [the SQLite dependency](./07-client-changes.md#native-rust-client-and-cli). If you use `miden-web3signer-authenticator` or `miden-client-integration-tests` directly, update those crates to 0.19.1 too.

If a Windows install fails because the generated `prepare` script calls `true`, replace `miden-skills sync || true` with `miden-skills sync || exit 0` in `package.json`. Keep any other commands in the script.

## Update Rust in CI

The client, CLI, node and validator require Rust **1.100.1** to build. The [protocol crates](https://github.com/0xMiden/protocol/blob/v0.19.0/Cargo.toml) still declare 1.98.1. A project that includes the client must satisfy the higher minimum.

If you build the Web SDK from source, use its [pinned toolchain](https://github.com/0xMiden/web-sdk/blob/v0.19.1/rust-toolchain.toml), `nightly-2026-11-06`. Applications consuming the npm packages do not need a Rust toolchain. For a contract's guest crate, see [Rust contracts and the compiler](./10-rust-sdk-compiler.md).

## Check the Testnet CLI

If you use midenup, check `miden client --version`. To check the `testnet` toolchain specifically, use `miden +testnet client --version`. The [manifest](https://0xmiden.github.io/midenup/v3/manifest.json) lists the client for each channel. While `testnet` selects channel 0.18.0, the command prints `miden-client 0.18.2`. This client cannot sync past the quorum change.

If your toolchain still supplies a v0.18 client, download the [standalone v0.19.1 CLI](https://github.com/0xMiden/rust-sdk/releases/tag/v0.19.1) for your platform. Name it `miden-client`, make it executable and put it on your path. Check that `miden-client --version` prints `miden-client 0.19.1`. Use that binary for [the first sync](./07-client-changes.md#verify-the-upgrade). The command `miden client` still runs the client selected by midenup.

## Run a local network

A v0.19 client can sync with **node v0.18.3** while the validator configuration stays fixed. The client tries `SyncChainMmrV2` and falls back to `SyncChainMmr` only for gRPC `Unimplemented`. The older endpoint can skip the block that authorizes a new validator set. [State sync implementation](https://github.com/0xMiden/rust-sdk/blob/v0.19.1/crates/rust-client/src/sync/state_sync.rs)

To test a quorum change, use **node v0.18.4**. It runs protocol v0.19.0. For a fresh local chain, use a separate client store. For private notes, enable the [`note-transport` profile](https://github.com/0xMiden/node/blob/v0.18.4/compose/note-transport.yml) and configure the client's transport endpoint.

### Upgrade existing services

Stop the services and back up their data directories. Use the v0.18.4 binaries for the following steps.

1. Run `miden-node migrate` for the node and `miden-validator migrate` for each validator. Pass each service its existing `--data-directory`. These migrations apply to the service databases. The [client store](./07-client-changes.md) opens separately.
2. Start a trusted full node. Set `--recovery.url` or `MIDEN_VALIDATOR_RECOVERY_URL` on each validator to that node's RPC URL. The validator uses it to catch up after missing blocks.
3. If you build `SignBlock` requests yourself, include the active protocol configuration whenever its commitment changes.

The [node release notes](https://github.com/0xMiden/node/releases/tag/v0.18.4) cover both migrations. If a script pipes command output to another process, read local tracing output from stderr.
