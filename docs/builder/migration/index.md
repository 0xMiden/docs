---
title: "v0.19 Migration Guide"
description: "Upgrade a Miden v0.18 application to follow validator quorum changes on Testnet and keep existing SQLite and browser stores."
pagination_prev: null
---

# Migrate from v0.18 to v0.19

At block **1,841,999**, public Testnet changed its validator quorum from two of two to one of two. A v0.18 client cannot sync past that block. Upgrade the client even if your application only reads accounts or notes.

Upgrading from v0.17? Start with the [v0.17 to v0.18 guide](versioned_docs/version-0.18/builder/migration/index.md).

## Before you upgrade

- **Existing wallet.** Stop writes and back up the store, signing keys and configuration. Test the upgrade on a copy on the same chain. [SQLite and IndexedDB](./07-client-changes.md) both support an in-place upgrade from v0.18.2. Clearing a store can lose private notes and keys.
- **Your own node.** You can deploy the client first. It falls back to the older RPC on node v0.18.3. Upgrade the [node and validators](./01-imports-dependencies.md#run-a-local-network) to v0.18.4 before changing the quorum.
- **Custom sync.** If you implement `NodeRpcClient` or verify blocks yourself, handle [validator changes during sync](./02-hashing-crypto.md). The standard Rust and Web clients do this for you.

## Quick upgrade

In a **native Rust application**, use Rust 1.100.1 or later and enable `tonic` for gRPC. Include the SQLite and protocol crates only if you depend on them directly.

```toml title="Cargo.toml"
[dependencies]
miden-client = { version = "=0.19.1", features = ["tonic"] }
miden-client-sqlite-store = "=0.19.1"
miden-protocol = "=0.19.0"
```

In a **Web application**, update the SDK and the React and wallet packages you use in one command. Installing them separately can leave npm trying to resolve v0.18 peer dependencies. Omit any packages you don't use and commit the updated lockfile.

```sh
npm install --save-exact \
  @miden-sdk/miden-wallet-adapter-base@0.19.1 \
  @miden-sdk/miden-wallet-adapter-react@0.19.1 \
  @miden-sdk/react@0.19.1 \
  @miden-sdk/miden-sdk@0.19.1
```

## What changes in your application?

| If you use… | What to check |
| --- | --- |
| [CLI or local services](./01-imports-dependencies.md) | Check the installed client, migrate the service databases and configure validator recovery. |
| [Account addresses or keys](./03-account-changes.md) | Set the address prefix for custom RPC URLs and handle missing keys. |
| [Notes](./04-note-changes.md) | Check consumed-note ordering, sent-note filters and absent values in Node.js. |
| [Development faucets](./05-asset-vault-faucet.md) | Track the payment by note ID when the faucet omits the mint transaction ID. |
| [Transactions](./06-transaction-changes.md) | Track overlapping React requests separately and check calls inside Web client callbacks. |
| [MASM](./08-masm-changes.md), [VM tools](./09-vm-assembler.md) or [Rust contracts](./10-rust-sdk-compiler.md) | Keep package versions separate from Rust crate versions. Check any VM patch changes in your lockfile. |

Porting a Rust contract to MASM is optional for the v0.19 client upgrade. To try it locally, [port the counter and its increment note to MASM](./rust-to-masm.md).

## Final checklist

- [ ] Sync past block 1,841,999 on Testnet. Close the client, reopen the same store and sync again.
- [ ] Compare the account IDs, local key commitments, private notes and pending transactions with your backup.
- [ ] If you provide a custom RPC, test a validator change, a second sync at the same height and a node without `SyncChainMmrV2`.
