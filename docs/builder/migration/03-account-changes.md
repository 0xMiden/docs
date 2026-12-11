---
sidebar_position: 3
title: "Account Changes"
description: "Migrate GetAccount and public foreign account requests, and read Web SDK key commitments with the right API."
---

# Account changes

## Move the account ID into the RPC request

In v0.17 the account ID and the request were separate arguments. The request itself carried the storage and vault options.

```rust title="v0.17"
let request = GetAccountRequest::new()
    .with_storage(StorageMapFetch::All)
    .with_vault(VaultFetch::Always);
let (block, proof) = rpc.get_account(id, request).await?;
```

In v0.18, construct the request with the ID and group the two policies in `AccountFetch`. `GetAccountRequest` no longer implements `Default`.

```rust title="v0.18"
use miden_client::rpc::domain::account::{
    AccountFetch, GetAccountRequest, StorageMapFetch, VaultFetch,
};

let fetch = AccountFetch::new()
    .with_storage(StorageMapFetch::All)
    .with_vault(VaultFetch::Always);
let request = GetAccountRequest::new(id).with_fetch(fetch);
let (block, proof) = rpc.get_account(request).await?;
```

Use `GetAccountRequest::new(id)` alone for a minimal read. The storage header still comes back. Both policies default to `Skip`, so map entries and vault assets need an explicit request if you want them up front. If you convert gRPC responses yourself, pass the same fetch policy to `AccountDetails::into_domain` so it can check that the proofs cover what you asked for. On the wire, `GetAccount` error codes 6 and 7 now decode to `StorageSlotNotFound` and `StorageSlotNotMap`. Update exhaustive matches that previously handled them as `Unknown`. [Tagged RPC request types](https://github.com/0xMiden/rust-sdk/blob/v0.18.2/crates/rust-client/src/rpc/domain/account.rs)

## Declare what a public foreign account needs

A v0.17 transaction passed `AccountStorageRequirements` directly to `ForeignAccount::public(id, slots)`. To keep fetching those slots and the vault up front, wrap the old requirements in `StorageMapFetch::Slots`.

```rust title="v0.18"
use miden_client::rpc::domain::account::{AccountFetch, StorageMapFetch, VaultFetch};
use miden_client::transaction::ForeignAccount;

let fetch = AccountFetch::new()
    .with_storage(StorageMapFetch::Slots(slots))
    .with_vault(VaultFetch::Always);
let foreign = ForeignAccount::public(id, fetch)?;
```

The accessor changes from `storage_slot_requirements()` to `fetch()`. A tracked public account can supply its inputs from the store at the sync height. The client fetches a missing witness and resolves skipped assets or storage keys on demand. For a known set of assets, see [vault proofs](./05-asset-vault-faucet.md). Rebuild saved transaction requests that contain a public foreign account declaration because its binary encoding changed. [Rust client v0.18.0 release](https://github.com/0xMiden/rust-sdk/releases/tag/v0.18.0)

## Read Web SDK key commitments

`account.getPublicKeyCommitments()` now throws if the SDK cannot identify exactly one standard auth component. A catch handler that treats this as “the account has no keys” can hide a custom auth layout or a mismatch between the component and SDK versions.

- For the keys your client holds locally, use `await client.keystore.getCommitments(account.id())`.
- For the keys authorized **on chain**, read a custom component through the package that defines its storage layout. For a standard component, use an SDK built against the matching standards revision.

[Web SDK v0.18.0 release](https://github.com/0xMiden/web-sdk/releases/tag/v0.18.0)
