---
title: "Account Operations"
sidebar_position: 4
description: "Query account state, move vault assets in MASM and read or upgrade a public account with the Rust client."
---

# Account Operations

During a transaction, the **native account** is the account whose state can change. The **active account** is the one whose procedures are executing. They normally coincide. A [foreign account call](../cross-component-calls.md) temporarily makes the foreign account active for reads.

## Read-only queries

Use `exec` inside an account procedure to query the protocol. For example, compare an asset's value at transaction start with its current value on the native account.

```masm
use miden::core::sys
use {AssetId, AssetValue} from miden::protocol::types
use miden::protocol::active_account
use miden::protocol::native_account

# [ASSET_ID, pad(12)] -> [CURRENT, INITIAL, pad(8)]
@account_procedure
pub proc asset_values(id: AssetId) -> (AssetValue, AssetValue)
    dupw exec.native_account::get_initial_asset
    # [INITIAL, ASSET_ID, ...]
    swapw exec.active_account::get_asset
    exec.sys::truncate_stack
end
```

Each query consumes one ID word and returns one value word. Duplicating the ID adds four elements, so `truncate_stack` restores the 16-element frame with both results on top. For a fungible asset with 100 units at the start and 40 sent so far, the two results are `[60, 0, 0, 0]` and `[100, 0, 0, 0]`. An absent asset reads as the zero word. Use `has_asset` if you only need a presence check.

These are the most common account queries. Each row gives the top of the stack before and after the call. `[]` means the procedure takes no arguments.

| Procedure in `active_account` | Input | Result |
| --- | --- | --- |
| `get_id` | `[]` | `[suffix, prefix]` |
| `get_nonce` | `[]` | `[nonce]` |
| `get_asset`, `has_asset` | `[ASSET_ID]` | `[ASSET_VALUE]` or `[present]` |
| `get_vault_root`, `compute_storage_commitment`, `get_code_commitment` | `[]` | One word for the selected part of the account |
| `get_num_procedures` | `[]` | `[count]` |
| `get_procedure_root` | `[index]` | `[PROC_ROOT]` |
| `has_procedure` | `[PROC_ROOT]` | `[present]` |

Use `has_procedure` to check availability when you know a procedure root. To ask whether the kernel recorded a call, use `native_account::was_procedure_called`. Add this helper to the module above to look up a native account procedure by index.

```masm
# [index] -> [was_called]
proc was_called_at(index: u8) -> i1
    exec.active_account::get_procedure_root
    exec.native_account::was_procedure_called
end
```

Use an index below `get_num_procedures`. Index zero identifies the authentication procedure, so `push.0 exec.was_called_at` returns `0` before authentication begins. The flag records tracked native calls. A call that only reads the ID through `get_id` is untracked, as are calls made from authentication. A zero flag therefore tells you less than a full execution trace.

| Procedure in `native_account` | Input | Result |
| --- | --- | --- |
| `get_initial_asset`, `has_initial_asset` | `[ASSET_ID]` | Initial value word or presence flag |
| `get_initial_vault_root`, `get_initial_storage_commitment`, `get_initial_commitment` | `[]` | Initial vault, storage or account commitment |
| `compute_commitment` | `[]` | Current native account commitment |
| `compute_delta_commitment` | `[]` | Commitment to the account changes |
| `was_procedure_called` | `[PROC_ROOT]` | `[was_called]` |

If the vault or storage has a net change or a code upgrade is pending, computing the delta before incrementing the nonce fails. Compute that delta inside [authentication](./authentication.md#nonce-management) after the increment. On an existing account, writing a new slot value and restoring the [initial value](./storage.md#low-level-storage-access) leaves that slot out of the delta.

## Mutations

A complete asset occupies two words, `[ASSET_ID, ASSET_VALUE]`. Both `native_account::add_asset` and `native_account::remove_asset` consume these words and return the **resulting vault value**. A transfer needs the original asset to fund an output note, so keep a copy before removing it.

Only the authentication procedure can call `native_account::incr_nonce`, once per transaction. An ordinary wallet procedure can move assets, then let the account's authentication procedure authorize the resulting changes.

## Read a public account from the Rust client

With a configured `NodeRpcClient` called `rpc`, request a public account header and proofs for specific assets in a single call.

```rust
use miden_client::rpc::domain::account::{AccountFetch, GetAccountRequest, VaultFetch};

let fetch = AccountFetch::new().with_vault(VaultFetch::Assets([asset_id].into()));
let request = GetAccountRequest::new(account_id).with_fetch(fetch.clone());
let (block, proof) = rpc.get_account(request).await?;
```

`AccountFetch` skips vault assets and storage map entries by default. Use `VaultFetch::Always` for the full vault or `VaultFetch::Assets` for up to `RpcLimits::vault_assets_limit` IDs. A [partial vault](../../migration/05-asset-vault-faucet.md#choose-which-assets-to-fetch) can prove that a requested asset is absent. An unrequested asset may have no proof.

For a transaction that reads another public account, pass the same policy to `ForeignAccount::public(account_id, fetch)?`. Use `.with_storage(StorageMapFetch::Slots(slots))` to request specific map entries.

## Upgrade account code

You can replace the code of an existing account. Install `UpgradeManager` (`miden_standards::account::upgrade`) and an `Authority` when creating an account that should support upgrades. The manager exposes the account procedure that starts the upgrade and checks authorization through the authority.

For a deployed user account with `UpgradeManager` and `Authority::AuthControlled`, the Rust client can build the upgrade request from the new `AccountCode`. The last line submits the transaction to the configured network.

```rust
use miden_client::transaction::TransactionRequestBuilder;

// new_code is an AccountCode built for this account's existing storage layout.
// The account's signer and native fee funds must be available to the client.
let request = TransactionRequestBuilder::new().build_account_code_upgrade(new_code)?;
client.submit_new_transaction(account_id, request).await?;
```

The old code authenticates the transaction. The new code takes effect after authentication. An account cannot be upgraded in its creation transaction, and only one upgrade may be pending per transaction.

:::warning Preserve the storage layout
Code upgrades leave storage untouched. The new code must use the existing slots and their layouts. The kernel does not check that compatibility. Keep `UpgradeManager`, or another authorized account procedure that calls `native_account::upgrade`, in the new code if future upgrades should remain possible.
:::

At the MASM level, `native_account::upgrade` takes `[NEW_CODE_COMMITMENT, STORAGE_UPGRADE_COMMITMENT]`. The storage word must be empty. The host must also receive the new code. The request builder above supplies it, while a custom request can use `.account_code_upgrade(new_code)` alongside its upgrade script.

Owner- or role-controlled upgrades must arrive through a note whose sender has the required authority. For network accounts, use an [UpgradeNote](./network-accounts.md#upgrade-a-network-account) with owner- or role-controlled access.

## When proof generation fails

A failed assertion stops execution. The client cannot produce a valid proof of that execution or commit the proposed changes. Check the original execution error before investigating network submission.

| Operation | Failure condition |
| --- | --- |
| `native_account::remove_asset` | Missing asset or insufficient balance |
| `active_account::get_procedure_root` | Index outside the account's procedure list |
| `assert` | Top element differs from `1` |
| `native_account::incr_nonce` | Called outside authentication or a second time |
| Kernel epilogue | Empty account patch **and** no input notes consumed |

During the epilogue, the kernel runs authentication and then checks for an empty transaction. A signature component that increments the nonce changes the account even if the script only reads it. A test account whose authentication does nothing can instead hit the [empty transaction error](../../tutorials/helpers/pitfalls.md#empty-transaction-no-state-change-no-notes).

## Example: ManagedWallet

This component reuses the standard payment-note receiver and note creator. It exposes `send_asset` for moving an asset to an existing output note and `asset_value` for reading the vault.

```masm
use {Asset, AssetId, AssetValue} from miden::protocol::types
use miden::protocol::active_account
use miden::protocol::native_account
use miden::protocol::output_note

pub use {receive_asset} from miden::standards::wallets::basic
pub use {create_note} from miden::standards::note::note_creator

# [ASSET_ID, ASSET_VALUE, note_idx, pad(7)] -> [pad(16)]
@account_procedure
pub proc send_asset(asset: Asset, note_idx: u16)
    dupw.1 dupw.1
    # [ASSET_ID, ASSET_VALUE, ASSET_ID, ASSET_VALUE, note_idx, ...]
    exec.native_account::remove_asset dropw
    # [ASSET_ID, ASSET_VALUE, note_idx, ...]
    exec.output_note::add_asset
end

# [ASSET_ID, pad(12)] -> [ASSET_VALUE, pad(12)]
@account_procedure
pub proc asset_value(id: AssetId) -> AssetValue
    exec.active_account::get_asset
end
```

Use `ManagedWallet` with signature authentication. The component already provides the wallet operations used here. If you add restrictions to `send_asset`, leave out `BasicWallet` so its unrestricted `move_asset_to_note` cannot bypass them. A standard P2ID note can call `receive_asset`. Call the re-exported [`create_note`](../notes/output-notes.md#create-a-note) first. To fund that output, pass its index below the two asset words to this component's `send_asset`.

Try sending 40 of 100 units on a zero-fee MockChain. Check that the output note contains 40 and `asset_value` returns 60 in its first element. With only 100 units, requesting 101 must fail before the note can be funded. For an additional limit on authorized spending, see [Patterns](../patterns.md).
