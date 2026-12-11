---
sidebar_position: 7
title: "Client Changes"
description: "Open an existing v0.17 store in v0.18, recover the native RPC cache, and update wallet and Node.js clients."
---

# Client changes

Before the first v0.18 open, make a backup of the v0.17 store and the signing keys used with it. An RPC sync cannot restore locally held secrets or private note data. Try the upgrade on a copy with the same account IDs and network.

## Native Rust client and CLI

V0.18 adds `vault_assets_limit` to the cached `RpcLimits`. A v0.17 cache entry contains four integers and the v0.18 reader expects five. If the entry exists, `ClientBuilder::build` can fail before the first sync. With the released v0.18.2 CLI the underlying error is `unexpected end of file`. A new database or an existing store with no cached limits skips this read. [Client builder](https://github.com/0xMiden/rust-sdk/blob/v0.18.2/crates/rust-client/src/builder.rs) · [RPC limits encoding](https://github.com/0xMiden/rust-sdk/blob/v0.18.2/crates/rust-client/src/rpc/domain/limits.rs)

For the standard SQLite store, work on a consistent backup. Stop processes using the original database. Use SQLite's backup command so committed data in the WAL is included. Copy the keystore separately if your client uses a filesystem keystore.

```sh
# Replace the source path with your existing v0.17 database.
sqlite3 /path/to/existing/store.sqlite3 ".backup 'upgrade-copy.sqlite3'"
sqlite3 upgrade-copy.sqlite3
```

Inspect the client-owned setting in the SQLite shell. If it contains the old **16-byte** value, remove just that cache entry from the copy.

```sql
SELECT scope, name, length(value) FROM settings
WHERE scope = 0 AND name = 'rpc_limits';

DELETE FROM settings
WHERE scope = 0 AND name = 'rpc_limits' AND length(value) = 16;
```

Close the SQLite shell, point the v0.18 client at the copy and the matching keystore, then sync against the v0.18 node. In the CLI configuration, these paths are `store_filepath` and `secret_keys_directory`. The client fetches the limits again. Confirm an existing account, signing key and private note are still accessible before switching over. If the old cache entry was absent or the error persists, keep the backup and diagnose the reported error before changing other data. [SQLite settings schema](https://github.com/0xMiden/rust-sdk/blob/v0.18.2/crates/sqlite-store/src/migrations/0001_init.sql) · [Store cache methods](https://github.com/0xMiden/rust-sdk/blob/v0.18.2/crates/rust-client/src/store/mod.rs)

If you implement your own `Store`, discard the legacy value in `SettingScope::Client` before constructing the client. The public user settings API addresses a different scope. Preserve the note transport cursor and tag settings during the migration.

## Browser IndexedDB

Open the v0.17 database under the **same origin and store name** with Web SDK v0.18. The first open removes the incompatible RPC limit cache automatically and preserves accounts, keys and notes. Importing an existing store dump strips the cache too. Sync once, then check the account IDs and the key commitments your signer holds. A fresh store name opens a different database. [Browser migration](https://github.com/0xMiden/web-sdk/pull/531)

From v0.18.1, `exportStore`, `importStore` and their React hooks are deprecated. Existing dumps are still supported. For new code, select the store with `storeName` and use the typed account, note and key APIs for the state you need to move. [Web SDK v0.18.1 release](https://github.com/0xMiden/web-sdk/releases/tag/v0.18.1)

## Web SDK containers in Node.js

`FeltArray`, `NoteArray`, `AccountIdArray` and other WASM-style containers now use the browser accessors in Node.js. Replace `values.length` with `values.length()` and use `values.get(i)` for an element. Use `Array.from(values)` before calling ordinary array methods in Node.js. Its `get` returns the stored object, while browser `get` returns a copy. Avoid relying on mutations through a retrieved element across runtimes. [Web SDK v0.18.0 release](https://github.com/0xMiden/web-sdk/releases/tag/v0.18.0)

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
