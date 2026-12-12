---
sidebar_position: 5
title: "Assets, Vault & Faucet Changes"
description: "Choose an account vault fetch policy, request proofs for particular assets and handle oversized vaults."
---

# Assets, vault & faucet changes

The protocol v0.18 release updates the VM dependency. Existing v0.17 asset IDs and faucet addresses do not need a new representation for this upgrade. The change for a client is **which vault data it receives** when it fetches an account. [Protocol changes from v0.17.1 to v0.18.0](https://github.com/0xMiden/protocol/compare/v0.17.1...v0.18.0)

## Choose which assets to fetch

| If the application needs… | Set the vault policy to… |
| --- | --- |
| Only the account header, or an occasional asset during execution | `VaultFetch::Skip` (the default). Execution can look up individual assets later. |
| A balance or proof of absence for known asset IDs | `VaultFetch::Assets(ids)`. Limit the set to `RpcLimits::vault_assets_limit` per request. |
| The full inventory of an account | `VaultFetch::Always`. Handle the node's size limit or use `NodeRpcClient::get_account_details`, which resolves oversized results. |
| A refresh relative to a vault you already hold | `VaultFetch::IfChangedFrom(root)`. Retain the vault whose root you sent so an omitted list can be reconciled with the header. |

```rust title="Request just the asset the transaction will read"
use miden_client::rpc::domain::account::{
    AccountFetch, AccountVaultDetails, GetAccountRequest, VaultFetch,
};

let fetch = AccountFetch::new().with_vault(VaultFetch::Assets([asset_id].into()));
let request = GetAccountRequest::new(account_id).with_fetch(fetch);
let (block, proof) = rpc.get_account(request).await?;
let Some(AccountVaultDetails::Partial(vault)) = proof.vault_details() else {
    return Err("expected proofs for the requested assets".into());
};
let asset = vault.get(asset_id)?;
```

For this request, `Ok(Some(asset))` gives you the asset and `Ok(None)` proves its absence. Looking up an untracked ID can return an error. Propagate that error instead of displaying a zero balance.

## Replace direct field access

The v0.17 `too_many_assets` and `assets` fields became three `AccountVaultDetails` variants.

| Variant | How to read it |
| --- | --- |
| `Assets(list)` | A `Skip` request also returns an empty list. With `IfChangedFrom`, reuse your cached vault when the header root matches. |
| `Partial(vault)` | Read the requested IDs as above, or call `into_partial_vault()` to take ownership of the proofs. |
| `TooManyAssets` | Fetch the vault separately with `sync_account_vault` or use `get_account_details` for a full account. |

`assets()` returns `None` for both `Partial` and `TooManyAssets`. For execution, `proof.into_account_inputs()?` preserves the available storage and vault proofs and checks them against the account header. [Tagged vault request and response types](https://github.com/0xMiden/rust-sdk/blob/v0.18.2/crates/rust-client/src/rpc/domain/account.rs)

## Repeated transactions that pay a fee

The CLI adds `track_fee_faucet` in v0.18.1. With its default value of `false`, the client fetches the faucet when needed. Set it to `true` if you repeatedly pay a fee in a token whose faucet has asset callbacks. Sync then tracks the current fee faucet and caches its witness. [Rust client v0.18.1 release](https://github.com/0xMiden/rust-sdk/releases/tag/v0.18.1)
