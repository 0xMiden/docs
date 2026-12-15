---
sidebar_position: 5
title: "Assets, Vault & Faucet Changes"
description: "Choose an account vault fetch policy, request proofs for particular assets and handle oversized vaults."
---

# Assets, vault & faucet changes

You can keep your [v0.17 asset IDs and faucet addresses](https://github.com/0xMiden/protocol/compare/v0.17.1...v0.18.0).

## Use `bigint` for large Web SDK amounts

The [v0.18.1 Web SDK and React hooks](https://github.com/0xMiden/web-sdk/releases/tag/v0.18.1) reject amounts passed as JavaScript `number` values unless they are safe integers. Check calls to `send` and `mint` and the `maxSupply` you set when creating a faucet.

For amounts above `Number.MAX_SAFE_INTEGER`, pass a `bigint`. Convert strings in base units directly with `BigInt("9007199254740993")`. Going through `Number` first rounds this value to `9007199254740992`.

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
