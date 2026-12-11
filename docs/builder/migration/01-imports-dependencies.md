---
sidebar_position: 1
title: "Imports & Dependencies"
description: "Pin the v0.18 host and service versions, including the v0.36 VM, and choose a compatible node."
---

# Imports & dependencies

Use the v0.18 patch releases for the components your app actually ships. These numbers describe different packages.

| Component | v0.17 application | v0.18 target |
| --- | --- | --- |
| Host Rust client, CLI and SQLite store | 0.17.x | 0.18.2 |
| Web SDK, React SDK and wallet adapters | 0.17.x | 0.18.2 |
| Protocol, standards and transaction crates | 0.17.x | 0.18.0 |
| VM, assembler and crypto **libraries** | 0.35.x | 0.36.x. The Rust client v0.18.2 lockfile resolves these to 0.36.2 |
| Local node | 0.17.x | 0.18.3 for protocol 0.18 |
| Rust contract guest SDK and compiler | `miden` 0.15.0, `cargo-miden` 0.11.0 | See [contract build compatibility](./10-rust-sdk-compiler.md) |

The Rust client and protocol declare Rust 1.98.1 as their minimum. Building node v0.18.3 from source requires Rust 1.99.1. When pinning VM crates directly, take their patch versions from one tested Cargo lockfile. The protocol v0.18.0 lockfile uses 0.36.1 and the Rust client v0.18.2 lockfile uses 0.36.2. [Client lockfile](https://github.com/0xMiden/rust-sdk/blob/v0.18.2/Cargo.lock) · [Protocol release](https://github.com/0xMiden/protocol/releases/tag/v0.18.0) · [Node v0.18.3 release](https://github.com/0xMiden/node/releases/tag/v0.18.3)

## Install the historical tools

Use midenup v1.3.0 or later. Pin the numbered channel so that a later change to the `testnet` alias does not change the tools used by your project.

```sh
midenup install 0.18.0
miden +0.18.0 client --version
```

The numbered channel includes the client, node and VM tools. The guest toolchain is a separate install. Point the application at a protocol v0.18 node and its matching note transport endpoint. If you use a remote prover, the numbered channel specifies remote prover v0.18.1. [Published toolchain manifest](https://0xmiden.github.io/midenup/v3/manifest.json) · [midenup usage](https://github.com/0xMiden/midenup/blob/v1.3.0/README.md)

## If you operate the local services

Back up the service databases and stop the services before applying their release migrations. Use the data directory and configuration of the instance you are upgrading.

- **Validator.** Node v0.18.0 requires `miden-validator migrate`. By v0.18.3 new genesis configurations use `miden-genesis build` and validator public key arguments use `0x`-prefixed hex.
- **Network transaction builder.** Node v0.18.3 requires `miden-ntx-builder migrate` for its database.
- **Funding service.** Replace `--deposit-scan-interval` with `--poll-interval`. From v0.18.1 startup requires an explicit bootstrap, a persistent data directory and `--signing-key-file` in place of `--account-file`.

Review the migration instructions for the services you run. [Node v0.18.0](https://github.com/0xMiden/node/releases/tag/v0.18.0) · [Node v0.18.1](https://github.com/0xMiden/node/releases/tag/v0.18.1) · [Node v0.18.3](https://github.com/0xMiden/node/releases/tag/v0.18.3)
