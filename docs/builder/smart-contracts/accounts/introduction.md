---
title: "What are Accounts?"
sidebar_position: 0
description: "Accounts are the primary actors in Miden — they store code, state, and assets, and execute provable state transitions."
---

# What are Accounts?

Wallets, smart contracts and token faucets are all accounts on Miden. Each account is an independent state machine. A transaction executes against one **native account** and can change that account's state. To transfer an asset to another account, the sender creates a [note](../notes/introduction.md) and the recipient consumes it in a separate transaction.

Most transactions execute locally on a client. For [network accounts](./network-accounts.md), a network transaction builder can execute and prove transactions. In both cases the network verifies a proof of execution. Independent accounts can process transactions in parallel.

## Anatomy of an account

An account has an immutable identifier and four parts that can change over its lifetime.

| Part | What it tells you |
| --- | --- |
| **ID** | Which account a note targets or a client wants to read |
| **Code** | Which procedures the account exposes, including its authentication procedure |
| **Storage** | What the application remembers across transactions, in up to 255 named [value or map slots](./storage.md) |
| **Vault** | Which fungible and non-fungible assets the account actually holds |
| **Nonce** | How the account distinguishes successive states. Changes to code, storage or assets require an increment. `AuthSingleSig` also increments it on a read-only script. |

The distinction between storage and the vault matters in [Miden Bank](../../tutorials/miden-bank/index.md). A deposit of 1,000 units adds the asset to the bank's vault and credits 1,000 to the depositor's map entry. Changing the entry alone would leave the bank without the corresponding funds.

## Composing an account

A [component](./components.md) contributes procedures and, optionally, storage. For example, the standard wallet exposes a procedure that payment notes call to deposit assets. Here is the body of that procedure with its MASM imports.

```masm
use {Asset} from miden::protocol::types
use miden::protocol::native_account

# [ASSET_ID, ASSET_VALUE, pad(8)] -> [pad(16)]
@account_procedure
pub proc receive_asset(asset: Asset)
    exec.native_account::add_asset dropw
end
```

The two words describe the asset's ID and value. The vault operation returns the resulting value. The wallet discards it because the caller expects no result.

Use the native Rust client to combine existing components. Given an assembled `counter` component, an `AuthSingleSig` called `auth` and a fresh 32-byte `seed`, this builds a signed variant of the [Quick Start counter](../../get-started/your-first-smart-contract/index.md).

```rust
use miden_client::account::{AccountBuilder, AccountType, component::BasicWallet};

let account = AccountBuilder::new(seed)
    .account_type(AccountType::Public)
    .with_component(auth)
    .with_component(BasicWallet)
    .with_component(counter)
    .build()?;
```

`BasicWallet` already includes `receive_asset`. Install it only once. The counter supplies `get_count` and `increment_count`. [Authentication](./authentication.md) requires the owner's signature for the whole transaction, including increments. The Quick Start's `NoAuth` demonstration instead allows anyone to act on the counter, including spending its assets.

## Account types

`AccountType` selects state visibility. The components determine what the account can do. For example, a faucet uses a `FungibleFaucet` component and token policy configuration.

| Type | What the network stores |
| --- | --- |
| `AccountType::Public` | Full state, which other clients can read |
| `AccountType::Private` | A commitment to the state. The owner must retain the full state offchain. |

The state commitment binds the ID, nonce, vault root, storage commitment and code commitment. A public account can still require a signature for every update.

## How accounts differ from EVM contracts

| | EVM | Miden |
| --- | --- | --- |
| **Execution** | Validators re-execute transactions | A client or network builder executes and proves the transaction |
| **State visibility** | Onchain storage is publicly readable | An account can keep state private |
| **Code structure** | Contract code at an address | Reusable components combined into one account interface |
| **Identity** | Externally owned accounts and contract accounts | Programmable accounts, including wallets |
| **Failure** | A reverted transaction can consume gas onchain | A failed local execution produces no valid proof or committed update |
