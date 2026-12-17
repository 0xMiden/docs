---
sidebar_position: 7
title: "Client Changes"
description: "Open an existing v0.17 store in v0.18, recover the native RPC cache, and update wallet and Node.js clients."
---

# Client changes

Before the first v0.18 open, make a backup of the v0.17 store and the signing keys used with it. Keep an untouched backup and try the upgrade on a separate copy. Use a node on the **same chain** as the original store. A fresh local chain has a different genesis and cannot recover your wallet. For an empty local test, follow [local network setup](./01-imports-dependencies.md#run-a-local-network).

## Native Rust client and CLI

The v0.18 client adds `vault_assets_limit` to the cached `RpcLimits`. A v0.17 cache entry contains four integers and the v0.18 reader expects five. If the entry exists, `ClientBuilder::build` can fail before the first sync. With the released v0.18.2 CLI the underlying error is `unexpected end of file`. A new database or an existing store with no cached limits skips this read. [Client builder](https://github.com/0xMiden/rust-sdk/blob/v0.18.2/crates/rust-client/src/builder.rs) · [RPC limits encoding](https://github.com/0xMiden/rust-sdk/blob/v0.18.2/crates/rust-client/src/rpc/domain/limits.rs)

### Quick fix for the SQLite store

Stop processes using the original store. Locate `store_filepath` and `secret_keys_directory` in the active `miden-client.toml`. For a project-local CLI, look in `.miden/`. Copy the configuration and keystore separately. In a new directory, use SQLite's backup command so the copy includes committed changes in the write-ahead log.

```sh
# Replace the source path with your existing v0.17 database.
sqlite3 -readonly /path/to/existing/store.sqlite3 ".backup 'upgrade-copy.sqlite3'"
sqlite3 upgrade-copy.sqlite3
```

Inspect the client-owned setting in the SQLite shell. If it contains the old **16-byte** value, remove just that cache entry from the copy.

```sql
SELECT scope, name, length(value) FROM settings
WHERE scope = 0 AND name = 'rpc_limits';

DELETE FROM settings
WHERE scope = 0 AND name = 'rpc_limits' AND length(value) = 16;

SELECT changes();
```

Expect `1` only when the old cache was present. A result of `0` means nothing changed. Leave all other settings alone, including user settings with the same name. Exit with `.quit`.

Point the **copied** configuration at the new database and keystore. Check any relative paths before opening it. Run these commands from the project that uses the copy, with a compatible endpoint on the original chain.

```sh
miden +0.18.0 client account
miden +0.18.0 client sync
miden +0.18.0 client notes
```

The client fetches fresh limits from the node. Confirm the original account IDs, signing keys and private notes are available. If opening still fails, keep the backup and investigate the error before changing anything else. [SQLite settings schema](https://github.com/0xMiden/rust-sdk/blob/v0.18.2/crates/sqlite-store/src/migrations/0001_init.sql) · [Store cache methods](https://github.com/0xMiden/rust-sdk/blob/v0.18.2/crates/rust-client/src/store/mod.rs)

### Custom Rust stores

Remove the old entry **before** calling `ClientBuilder::build`. The public user settings API addresses a different scope. Leave note transport cursors and tags intact.

```rust
use miden_client::store::{SettingScope, Store, StoreError};

async fn clear_legacy_limits(store: &dyn Store) -> Result<(), StoreError> {
    let scope = SettingScope::Client;
    let limits = store.get_setting(scope, "rpc_limits".into()).await?;
    if limits.is_some_and(|bytes| bytes.len() == 16) {
        store.remove_setting(scope, "rpc_limits".into()).await?;
    }
    Ok(())
}
```

## Browser IndexedDB

For a store stamped by a stable v0.17 client, open the database under the **same origin and store name**. The v9 IndexedDB migration removes the incompatible RPC cache and preserves accounts, keys and notes. Importing an existing dump strips the cache too. Sync and compare the account IDs and local key commitments with the backup. A fresh store name opens a separate database.

Check older or unversioned stores before opening them. The earlier v8 migration clears stores without a client version stamp or with a version before `0.17.0`. Keep the original backup for rollback. An older SDK can refuse to open a newer database. [IndexedDB migration rules](https://github.com/0xMiden/web-sdk/blob/v0.18.2/crates/idxdb-store/src/ts/schema.ts) · [Browser migration](https://github.com/0xMiden/web-sdk/pull/531)

From v0.18.1, `exportStore`, `importStore` and their React hooks are deprecated. Existing dumps are still supported. For new code, select the store with `storeName` and use the typed account, note and key APIs for the state you need to move. [Web SDK v0.18.1 release](https://github.com/0xMiden/web-sdk/releases/tag/v0.18.1)

## Web SDK containers in Node.js

`FeltArray`, `NoteArray`, `AccountIdArray` and other WASM-style containers now use the browser accessors in Node.js. Replace `values.length` with `values.length()` and use `values.get(i)` for an element. For example, convert a `FeltArray` to integers in either runtime.

```ts
import type { FeltArray } from "@miden-sdk/miden-sdk";

function integers(values: FeltArray) {
  return Array.from({ length: values.length() }, (_, i) => values.get(i).asInt());
}
```

Node.js returns the stored object from `get`. The browser returns a copy. Avoid relying on mutations through a retrieved element. [Web SDK v0.18.0 release](https://github.com/0xMiden/web-sdk/releases/tag/v0.18.0)

## React wallet adapters

`WalletContextState` now describes `useWallet()`. Its request methods can be `undefined`, and `connect` requires the private-data permission and network. In a component, wire the click handler to a callback.

```tsx
import { PrivateDataPermission, WalletAdapterNetwork } from "@miden-sdk/miden-wallet-adapter-base";
import { useWallet } from "@miden-sdk/miden-wallet-adapter-react";

function ConnectButton() {
  const { connect } = useWallet();
  return (
    <button onClick={() => connect(PrivateDataPermission.UponRequest, WalletAdapterNetwork.Devnet)}>
      Connect
    </button>
  );
}
```

Choose the wallet adapter network that matches your deployment. Code that needs MidenFi's `createAccount` should use `useMidenFiWallet()` and its `MidenFiWalletContextState`. [Wallet adapter change](https://github.com/0xMiden/web-sdk/pull/511)

## CLI jobs that consume notes

As of v0.18.1, `consume-notes` can split a run across transactions. `--notes-per-tx` defaults to 40, with a maximum of 1,024. If a later transaction fails, earlier ones can already have committed. Sync and list the remaining notes before retrying. [Rust client v0.18.1 release](https://github.com/0xMiden/rust-sdk/releases/tag/v0.18.1)
