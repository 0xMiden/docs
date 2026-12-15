---
sidebar_position: 1
title: "Imports & Dependencies"
description: "Pin the v0.18 host and service versions, including the v0.36 VM, and choose a compatible node."
---

# Imports & dependencies

Use the versions below for the components your app ships. For MASM dependencies, see [`miden-project.toml`](./08-masm-changes.md#update-dynamic-dependencies).

| Component | v0.17 application | v0.18 target |
| --- | --- | --- |
| Host Rust client, CLI and SQLite store | 0.17.x | 0.18.2 |
| Web SDK, React SDK and wallet adapters | 0.17.x | 0.18.2 |
| Rust protocol, standards and transaction crates | 0.17.x | 0.18.0 |
| VM, assembler and crypto **libraries** | 0.35.x | 0.36.x. The Rust client v0.18.2 lockfile resolves these to 0.36.2 |
| Local node | 0.17.x | 0.18.3 for protocol 0.18 |
| Rust contract guest SDK and compiler | `miden` 0.15.0, `cargo-miden` 0.11.0 | See [contract build compatibility](./10-rust-sdk-compiler.md) |

The Rust client and protocol declare Rust 1.98.1 as their minimum. Building node v0.18.3 from source requires Rust 1.99.1. When pinning VM crates directly, take their patch versions from one tested Cargo lockfile. The protocol v0.18.0 lockfile uses 0.36.1 and the Rust client v0.18.2 lockfile uses 0.36.2. [Client lockfile](https://github.com/0xMiden/rust-sdk/blob/v0.18.2/Cargo.lock) · [Protocol release](https://github.com/0xMiden/protocol/releases/tag/v0.18.0) · [Node v0.18.3 release](https://github.com/0xMiden/node/releases/tag/v0.18.3)

## Pin the CLI

Use midenup v1.3.0 or later. The numbered channel keeps the same tools when the `testnet` alias moves to a newer release.

```sh
midenup install 0.18.0
miden +0.18.0 client --version
```

Expect `miden-client 0.18.2`. The channel also lists optional components. Install the node separately if you want to run it through midenup. If you use a remote prover, the channel specifies v0.18.1. See the [toolchain manifest](https://0xmiden.github.io/midenup/v3/manifest.json) and [midenup commands](https://github.com/0xMiden/midenup/blob/v1.3.0/README.md).

## Run a local network

For a **new test chain**, use Docker Compose 2.34.0 or later. Choose one of these setups. They use the same ports.

**Chain only.** Install the optional node component and start it.

```sh
midenup install 0.18.0 --component node
miden +0.18.0 node up
```

**Chain and private notes.** Start the published v0.18.3 network with the `note-transport` profile. The default network omits this service.

```sh
network=oci://ghcr.io/0xmiden/miden-local-network:v0.18.3
docker compose -p miden-018 -f "$network" --profile note-transport up -d
```

Once the node is ready, run the following in an **empty directory**. Omit `--note-transport-endpoint` and its URL for a chain-only test. The CLI leaves private note transport disabled for `localhost` unless you supply the endpoint.

```sh
miden +0.18.0 client init --local --network localhost \
  --note-transport-endpoint http://localhost:57292
miden +0.18.0 client sync
```

Native clients use `http://localhost:57291` for RPC. Browser clients use `http://rpc.localhost` for RPC and `http://ntl.localhost` for note transport. Check [private note delivery](./04-note-changes.md) separately.

Stop the first setup with `miden +0.18.0 node down`. For the second, run `docker compose -p miden-018 -f "$network" --profile note-transport down` in the same shell. See [local network development](https://github.com/0xMiden/node/blob/v0.18.3/docs/external/src/local-network-development.md).

## If you operate the local services

Back up the service databases and stop the services before applying their release migrations. Use the data directory and configuration of the instance you are upgrading.

- **Validator.** When upgrading to [node v0.18.0](https://github.com/0xMiden/node/releases/tag/v0.18.0), run `miden-validator migrate`. In v0.18.3, use `0x`-prefixed hex for validator public keys in scripts for the validator, funding service and network monitor.
- **Genesis scripts.** In v0.18.3, replace `miden-validator genesis` with `miden-genesis build` and rename `MIDEN_VALIDATOR_GENESIS_*` to `MIDEN_GENESIS_*`. If you use `faucet` or `record-nonces`, pass [command-line flags](https://github.com/0xMiden/node/blob/v0.18.3/bin/genesis/README.md) instead of `config.json` or `nonces.json`.
- **Network transaction builder.** Run `miden-ntx-builder migrate` when upgrading its database to [v0.18.3](https://github.com/0xMiden/node/releases/tag/v0.18.3).
- **Funding service.** Replace `--deposit-scan-interval` with `--poll-interval`. Starting with [v0.18.1](https://github.com/0xMiden/node/releases/tag/v0.18.1), bootstrap the service explicitly, persist its data directory and replace `--account-file` with `--signing-key-file`.
