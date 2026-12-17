---
title: "v0.18 Migration Guide"
description: "Upgrade a Miden v0.17 application to v0.18, including existing stores, account reads, private note delivery and Web SDK transactions."
pagination_prev: null
---

# Migrate from v0.17 to v0.18

If you run your own node, upgrade it first. [Node v0.18.0](https://github.com/0xMiden/node/releases/tag/v0.18.0) accepts v0.17 clients. The [v0.18 Rust client](https://github.com/0xMiden/rust-sdk/releases/tag/v0.18.0) needs the new account RPC and note transport APIs. The [Web SDK](https://github.com/0xMiden/web-sdk/releases/tag/v0.18.0) also changes how you sign transactions and submit batches.

Upgrading from v0.16? Start with the [v0.16 to v0.17 guide](versioned_docs/version-0.17/builder/migration/index.md).

## Before you upgrade

- **Existing wallet.** Stop writes and back up the store, signing keys and configuration. Open a copy on the **same chain**. Check [store compatibility](./07-client-changes.md) before the first v0.18 open. A sync cannot recover local keys or private note data.
- **Fresh local test.** Use [node v0.18.3 and an empty store](./01-imports-dependencies.md#run-a-local-network). A new local chain has its own genesis. Keep your existing wallet separate.

:::warning Public Testnet
A v0.18 client cannot sync past the first validator quorum change. For public Testnet, carry these code changes forward to the [v0.19 Rust client](https://github.com/0xMiden/rust-sdk/releases/tag/v0.19.0) or [v0.19 Web SDK](https://github.com/0xMiden/web-sdk/releases/tag/v0.19.0) before syncing. [Node v0.18.4](https://github.com/0xMiden/node/releases/tag/v0.18.4) already runs protocol v0.19.
:::

## Quick upgrade

In a **native Rust application**, enable `tonic` for gRPC. Include the SQLite and protocol crates only if you depend on them directly.

```toml title="Cargo.toml"
[dependencies]
miden-client = { version = "=0.18.2", features = ["tonic"] }
miden-client-sqlite-store = "=0.18.2"
miden-protocol = "=0.18.0"
```

In a **Web application**, run the first command and add the React or wallet packages you use. Commit the updated lockfile.

```sh
npm install --save-exact @miden-sdk/miden-sdk@0.18.2
# React
npm install --save-exact @miden-sdk/react@0.18.2
# React wallet adapter
npm install --save-exact @miden-sdk/miden-wallet-adapter-base@0.18.2 @miden-sdk/miden-wallet-adapter-react@0.18.2
```

For a **Rust contract**, keep the guest `miden` crate and `cargo-miden` on their own release lines. Check [compiler compatibility](./10-rust-sdk-compiler.md) before editing the contract manifest.

## What changes in your application?

| If you use… | What to change |
| --- | --- |
| [CLI, node or prover](./01-imports-dependencies.md) | Pin each service to a version that speaks the target protocol. |
| [Existing client stores](./07-client-changes.md) | Check the native RPC cache or let the browser migrate its database. |
| [Account RPC or foreign accounts](./03-account-changes.md) | Pass the ID to `GetAccountRequest::new` and select storage and vault policies with `AccountFetch`. |
| [Assets and vaults](./05-asset-vault-faucet.md) | Use `bigint` for large amounts in JavaScript. Distinguish a missing asset from one you did not request. |
| [Private notes](./04-note-changes.md) | Check the transport endpoint. Custom transports must page to a fixed bound. |
| [Transaction requests](./06-transaction-changes.md) | Pass auth preimages, name the account on each batch item and rebuild saved public foreign account requests. |
| [Custom proof verification](./02-hashing-crypto.md) | Check the leaf position and path depth against the trusted tree. |
| [MASM](./08-masm-changes.md) and [VM tooling](./09-vm-assembler.md) | Check the versions in `miden-project.toml`, package exports and the v4 debug format. |
| [Rust contracts](./10-rust-sdk-compiler.md) | Execute your existing packages against the v0.18 host. |

## Final checklist

- [ ] Confirm that the account IDs, local key commitments and private notes match the backup after syncing on the original chain.
- [ ] Read a public account and execute a transaction that uses a foreign account's vault or storage map.
- [ ] If you receive private notes, verify delivery separately from chain sync. Add a tag and check that existing tags do not replay their history.
- [ ] Submit a batch with the intended account on each item and check that every transaction commits.
- [ ] Run a representative note or account procedure from the packages you ship and check the resulting state.
