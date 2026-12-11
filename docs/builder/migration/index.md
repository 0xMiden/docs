---
title: "v0.18 Migration Guide"
description: "Upgrade a Miden v0.17 application to v0.18, including existing stores, account reads, private note delivery, and Web SDK transactions."
pagination_prev: null
---

# Migrate from v0.17 to v0.18

Start by checking which node your application will use. Node v0.18.0 accepts v0.17 clients and adds support for VM v0.36. Upgrading the client is a separate step. Its account RPC, private note transport and Web SDK transaction APIs all changed in v0.18. [Node v0.18.0 release](https://github.com/0xMiden/node/releases/tag/v0.18.0) · [Rust client v0.18.0 release](https://github.com/0xMiden/rust-sdk/releases/tag/v0.18.0) · [Web SDK v0.18.0 release](https://github.com/0xMiden/web-sdk/releases/tag/v0.18.0)

:::warning Choose a network for this migration
Use a local node v0.18.3 running protocol v0.18 to verify this guide. Public Testnet has already crossed a validator quorum change. A v0.18 client cannot sync past that block. For Testnet, continue to client v0.19 after this step. Node v0.18.4 already implements protocol v0.19. [Node v0.18.4 release](https://github.com/0xMiden/node/releases/tag/v0.18.4) · [Client v0.19 release](https://github.com/0xMiden/rust-sdk/releases/tag/v0.19.0)
:::

Coming from v0.16? Start with the [v0.16 to v0.17 guide](https://github.com/0xMiden/docs/blob/20c4bc8da7a9971d6a64f236af42df7f59a079ab/versioned_docs/version-0.17/builder/migration/index.md).

## Upgrade your dependencies

For a Rust **application**, update the crates it uses. This example pins the client and SQLite backend together. Protocol crates have their own patch version.

```toml title="Cargo.toml"
[dependencies]
miden-client = "=0.18.2"
miden-client-sqlite-store = "=0.18.2"
miden-protocol = "=0.18.0"
```

For a Web or React application, update the packages you already use and commit the resulting lockfile.

```sh
npm install --save-exact @miden-sdk/miden-sdk@0.18.2 @miden-sdk/react@0.18.2
```

For a **Rust contract**, keep the guest `miden` crate and `cargo-miden` on their own release lines. See [Rust contracts and the compiler](./10-rust-sdk-compiler.md) before changing the contract manifest.

## Follow the upgrade in order

1. **Back up the v0.17 store and keys.** Try the upgrade on a copy. Existing browser and native stores handle the old RPC cache differently. [Client changes and store recovery](./07-client-changes.md)
2. **Pin the node, Rust or Web SDK, and tools.** Check the protocol version behind your endpoints. [Dependencies and service versions](./01-imports-dependencies.md)
3. **Update the data your app reads.** Move the account ID into the request, choose which vault or storage proofs to fetch, and update custom note transports. [Accounts](./03-account-changes.md) · [Vaults and faucets](./05-asset-vault-faucet.md) · [Notes](./04-note-changes.md)
4. **Update transaction construction and signing.** Put an executing account on each Web batch item, supply auth preimages to the builder, and rebuild saved requests containing public foreign accounts. [Transactions](./06-transaction-changes.md)
5. **Check packages and proofs your app consumes.** Exercise custom proof verification, package visibility and any tools that read debug information. [Hashing and crypto](./02-hashing-crypto.md) · [MASM](./08-masm-changes.md) · [VM and assembler](./09-vm-assembler.md)

## Verify the upgrade

- [ ] Open a copy of the v0.17 store with v0.18. Confirm the expected account IDs, signing keys and private notes are available after a sync.
- [ ] Read a tracked public account and one used as a foreign account. Execute a transaction that needs a vault asset or a storage map entry.
- [ ] If you receive private notes, sync through two pages or add a tag and verify that previously covered tags do not replay their history.
- [ ] If you submit batches, execute one with the intended signer for each item. If you ship contracts, load your actual packages and execute a representative note or account procedure on the v0.18 stack.
