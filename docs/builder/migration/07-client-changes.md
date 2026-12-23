---
sidebar_position: 7
title: "Client Changes"
description: "Open an existing SQLite or IndexedDB wallet, avoid destructive React resets and check sync past the Testnet quorum change."
---

# Client changes

Stop writes and keep an untouched backup of your wallet, configuration and signing keys before opening the store with a newer client. Test a copy on the **same chain**. A new local chain has a different genesis. Sync cannot recover local signing keys or the private note data you kept in the store.

## Native Rust client and CLI

Keep your SQLite store. The [v0.19.1 migrations](https://github.com/0xMiden/rust-sdk/tree/v0.19.1/crates/sqlite-store/src/migrations) are the same as in v0.18.2. The [cached RPC limits](https://github.com/0xMiden/rust-sdk/blob/v0.19.1/crates/rust-client/src/rpc/domain/limits.rs) still contain five integers. Leave the v0.18 `rpc_limits` entry in place. The cache repair for a v0.17 store does not apply.

For the CLI, check `store_filepath` and `secret_keys_directory` in the active `miden-client.toml`. Use SQLite's backup facility so the copy includes committed changes in the write-ahead log. Copy the keystore and configuration separately and make sure the copied configuration resolves both paths to the copies.

If your application also uses `rusqlite` directly, [`miden-client-sqlite-store` v0.19.1](https://github.com/0xMiden/rust-sdk/blob/v0.19.1/crates/sqlite-store/Cargo.toml) moves from `rusqlite` 0.37 to 0.43. Align dependencies that link SQLite if Cargo reports conflicting `libsqlite3-sys` versions.

## Browser IndexedDB

Close other tabs using the store. Reopen it under the same origin and store name. Keep your backup for rollback because the older SDK can refuse to open the upgraded database.

- **From v0.18.1 or [v0.18.2](https://github.com/0xMiden/web-sdk/blob/v0.18.2/crates/idxdb-store/src/ts/schema.ts)**, Dexie upgrades from version 10 to 12. [Versions 11 and 12](https://github.com/0xMiden/web-sdk/blob/v0.19.1/crates/idxdb-store/src/ts/schema.ts) add or replace indexes on notes, account headers, foreign code and tags. They preserve existing rows.
- **From v0.18.0**, Dexie first runs the version 10 cleanup. It removes tags added for individual notes unless the note is still Expected or Unverified. Account and subscription tags stay in place.

In [v0.19.1](https://github.com/0xMiden/web-sdk/releases/tag/v0.19.1), importing an account file or a public account from a seed saves the keys before tracking the account. A retry checks and reuses stored keys. If the account is already tracked, the import fails. Check the account ID in the store before retrying.

:::warning React storage helpers
Opening the store runs the schema upgrade. [`migrateStorage`](https://github.com/0xMiden/web-sdk/blob/v0.19.1/packages/react-sdk/src/utils/storage.ts) calls `clearMidenStorage` when the stored version is missing or differs from the one you pass. Remove any automatic call that would clear the wallet on an SDK version bump.
:::

Both helpers now target **every** IndexedDB database on the origin whose name starts with the case-sensitive prefix `MidenClientDB_`. A custom name outside that prefix is excluded. The previous match looked for `miden` anywhere in the name, ignoring case.

For a local React wallet, `MidenConfig.storeName` selects the database and scopes the session account. If you previously used the default store, leave the name unset. A new name opens a separate wallet. A [connected signer](https://github.com/0xMiden/web-sdk/blob/v0.19.1/packages/react-sdk/src/context/MidenProvider.tsx) selects its own store.

## Verify the upgrade

After [updating the Testnet CLI](./01-imports-dependencies.md#check-the-testnet-cli), run `miden +testnet client sync` from the directory containing the local `.miden` copy. Look for `State synced to block` followed by the height. Use `miden +testnet client account` and `miden +testnet client notes` to inspect the store.

In an application, you can sync the chain separately from note transport to isolate delivery problems.

| Client | Sync | Check the stored height |
| --- | --- | --- |
| Rust | `client.sync_chain().await?` | `client.get_sync_height().await?` |
| Web SDK | `await client.syncChain()` | `await client.getSyncHeight()` |

On Testnet, expect a height above **1,841,999**. Close and reopen the copy, sync again and compare the accounts, key commitments and private notes with your backup.

If you see `quorum is 1 but must equal the validator count of 2`, a v0.18 decoder is still reading the header. Check which [client or SDK](./01-imports-dependencies.md) is actually running. Deleting the store will not fix this error.
