---
sidebar_position: 1
title: "Testing with MockChain"
description: "Test contracts on MockChain, including Miden Bank MASM packages and native Rust transaction fixtures."
---

# Testing with MockChain

MockChain provides a local simulation of the Miden blockchain for testing your contracts without connecting to a network. This guide covers testing patterns for account components, note scripts, and transaction scripts.

## Overview

MockChain simulates:
- Block production and proving
- Account state management
- Note creation and consumption
- Transaction execution

This enables fast, deterministic testing of your Miden contracts.

:::tip Testing Miden Bank
For the [MASM bank](../miden-bank/00-project-setup.md), use the manifests, lock and native modules in `examples/miden-bank`. Run `cargo test --locked -p integration` there. Its code assembles MASM from source in memory. Skip the generic project setup below and go to [Creating Account from Package](#creating-account-from-package).
:::

## Test Project Setup

Create an integration test crate alongside your contracts:

```text
your-project/
├── contracts/
│   ├── my-account/
│   └── my-note/
└── integration/
    ├── Cargo.toml
    ├── src/
    │   ├── lib.rs        # Exports test helpers
    │   └── helpers.rs    # Test utilities
    └── tests/
        └── my_test.rs    # Test files
```

### Cargo.toml for Tests

```toml title="integration/Cargo.toml"
[package]
name = "integration"
version = "0.1.0"
edition = "2024"
rust-version = "1.98.1"

[[test]]
name = "my_test"
path = "tests/my_test.rs"

[dependencies]
anyhow = "1.0"
tokio = { version = "1", features = ["rt-multi-thread", "macros"] }
miden-protocol = "0.19"
miden-standards = { version = "0.19", features = ["testing"] }
miden-testing = "0.19"
rand = "0.10"
```

Export the helpers from the integration crate:

```rust title="integration/src/lib.rs"
pub mod helpers;
```

## Building Contracts for Tests

Both MASM examples assemble their contracts from source inside the native Rust test. In the [counter workspace](../../get-started/setup/installation.md#rust-project), `CounterPackages::build()` assembles the component, attaches its storage schema and links the increment note to it. The [complete test](#complete-test-example) uses both packages.

In Miden Bank, call `bank_package()` once and pass the result to `script_package()` for each note or transaction script. This ensures that the scripts call the same procedures as the bank account under test.

## MockChain Basics

### Creating a MockChain

Use the builder pattern to set up your test environment:

```rust
use miden_testing::{Auth, MockChain};

#[tokio::test]
async fn my_test() -> anyhow::Result<()> {
    // Create builder
    let mut builder = MockChain::builder();

    // Add accounts, faucets, notes...

    // Build the chain
    let mut mock_chain = builder.build()?;

    Ok(())
}
```

### Adding a Faucet

Faucets mint assets for testing:

```rust
use miden_protocol::account::auth::AuthScheme;

// Create a faucet with 1,000,000 max supply and 100 initial tokens
let faucet = builder.add_existing_basic_faucet(
    Auth::BasicAuth {
        auth_scheme: AuthScheme::Falcon512Poseidon2,
    },
    "TEST",           // Token symbol
    1_000_000,        // Max supply
    Some(100),        // Initial token supply
)?;
```

### Adding Wallet Accounts

Create accounts with initial assets:

```rust
use miden_protocol::{account::auth::AuthScheme, asset::FungibleAsset};

// Create a wallet with 100 tokens from the faucet
let sender = builder.add_existing_wallet_with_assets(
    Auth::BasicAuth {
        auth_scheme: AuthScheme::Falcon512Poseidon2,
    },
    [FungibleAsset::new(faucet.id(), 100)?.into()],
)?;
```

## Creating Custom Accounts

For accounts with custom components, create configuration helpers:

```rust title="integration/src/helpers.rs"
use miden_protocol::account::{component::InitStorageData, AccountType};

#[derive(Clone)]
pub struct AccountCreationConfig {
    pub account_type: AccountType,
    pub init_storage_data: InitStorageData,
}

impl Default for AccountCreationConfig {
    fn default() -> Self {
        Self {
            account_type: AccountType::Public,
            init_storage_data: InitStorageData::default(),
        }
    }
}
```

### Creating Account from Package

The following bank snippets use the companion project's `integration` crate. The bank package includes an explicit schema with a zero flag and an empty map. The test helper adds `BasicWallet` and `NoAuth`. The network client uses the owner's `AuthSingleSig` instead.

Start a fresh `#[tokio::test]` returning `anyhow::Result<()>`. Put the snippets from here through **Reading Storage After Transaction** inside that function in order and finish it with `Ok(())`. The builder creates the input notes directly, so the sender starts with an empty wallet.

```rust
use integration::{
    bank::{bank_package, script_package, BALANCES, INITIALIZED},
    helpers::{create_testing_account_from_package, create_testing_note_from_package, NoteCreationConfig},
};
use miden_protocol::account::StorageSlotName;
use miden_testing::{Auth, MockChain};

let mut builder = MockChain::builder();
let faucet = builder.add_existing_basic_faucet(Auth::IncrNonce, "TEST", 10_000, None)?;
let sender = builder.add_existing_wallet(Auth::IncrNonce)?;
let package = bank_package()?;
let initialized_slot = StorageSlotName::new(INITIALIZED)?;
let balances_slot = StorageSlotName::new(BALANCES)?;
let account = create_testing_account_from_package(package.clone(), Default::default())?;
builder.add_account(account.clone())?;
```

## Creating Notes

### Creating Notes with Assets

Use the faucet and sender from the builder above. Link the note to the same bank package that created the account.

```rust
use miden_protocol::{asset::FungibleAsset, note::NoteAssets, transaction::RawOutputNote};

let asset = FungibleAsset::new(faucet.id(), 1_000)?;
let deposit_note = create_testing_note_from_package(
    script_package("deposit-note", &package)?,
    sender.id(),
    NoteCreationConfig {
        assets: NoteAssets::new(vec![asset.into()])?,
        ..Default::default()
    },
)?;
builder.add_output_note(RawOutputNote::Full(deposit_note.clone()));
```

### Creating Notes with Inputs

A withdrawal request carries no assets. Use the bank's [14-element format](../miden-bank/07-output-notes.md) for a payment of 500 units. This fixed output serial is for a single MockChain test.

```rust
use integration::bank::withdrawal_storage;
use miden_protocol::{note::NoteType, Word};

let payment = FungibleAsset::new(faucet.id(), 500)?;
let serial = Word::from([11u32, 22, 33, 44]);
let storage = withdrawal_storage(sender.id(), payment, serial, NoteType::Public);
let request = create_testing_note_from_package(
    script_package("withdraw-request-note", &package)?,
    sender.id(),
    NoteCreationConfig { storage, ..Default::default() },
)?;
builder.add_output_note(RawOutputNote::Full(request.clone()));
```

## Executing Transactions

### Transaction with Script

For the bank, commit initialization before trying to consume a deposit. Build the chain once, after registering all accounts and notes.

```rust
use miden_protocol::transaction::TransactionScript;

let mut mock_chain = builder.build()?;
let init_package = script_package("init-tx-script", &package)?;
let executed_tx = mock_chain
    .build_transaction(account.id())
    .tx_script(TransactionScript::from_package(&init_package)?)
    .build()?
    .execute()
    .await?;
mock_chain.add_pending_executed_transaction(&executed_tx)?;
mock_chain.prove_next_block()?;
```

### Basic Transaction Execution

```rust
let executed_tx = mock_chain
    .build_transaction(account.id())
    .authenticated_input_note(deposit_note.id())
    .build()?
    .execute()
    .await?;
mock_chain.add_pending_executed_transaction(&executed_tx)?;
mock_chain.prove_next_block()?;
```

### Transactions with Expected Output Notes

The bank pays the note sender. Build the expected P2ID independently. The following execution checks its output and leaves the chain at the deposit block until you commit the withdrawal.

```rust
use miden_client::note::{Note, NoteTag, P2idNoteStorage, PartialNoteMetadata};

let expected = Note::new(
    NoteAssets::new(vec![payment.into()])?,
    PartialNoteMetadata::new(account.id(), NoteType::Public)
        .with_tag(NoteTag::with_account_target(sender.id())),
    P2idNoteStorage::new(sender.id()).into_recipient(serial),
);
let withdrawal = mock_chain
    .build_transaction(account.id())
    .authenticated_input_note(request.id())
    .expected_output_notes(vec![RawOutputNote::Full(expected.clone())])
    .build()?
    .execute()
    .await?;
assert_eq!(withdrawal.output_notes().num_notes(), 1);
assert_eq!(withdrawal.output_notes().get_note(0).header(), expected.header());
```

## Verifying State Changes

### Reading Storage After Transaction

Read the committed account after each block. For this single-depositor fixture the vault and the ledger agree.

```rust
use integration::bank::balance_key;
use miden_protocol::account::StorageMapKey;

let key = StorageMapKey::new(balance_key(sender.id(), asset));
let before = mock_chain.committed_account(account.id())?;
assert_eq!(before.storage().get_item(&initialized_slot)?, Word::from([1u32, 0, 0, 0]));
assert_eq!(before.storage().get_map_item(&balances_slot, key)?, asset.to_value_word());
assert_eq!(u64::from(before.vault().get_balance(asset.id())?), 1_000);

mock_chain.add_pending_executed_transaction(&withdrawal)?;
mock_chain.prove_next_block()?;
let after = mock_chain.committed_account(account.id())?;
assert_eq!(after.storage().get_map_item(&balances_slot, key)?, payment.to_value_word());
assert_eq!(u64::from(after.vault().get_balance(asset.id())?), 500);
```

## Testing Error Conditions

### Expecting Transaction Failure

Check the specific assertion. For example, run the deposit **before** the initialization transaction on a fresh chain. The bank tests depend on `miden-tx` for the error-matching macro.

```rust
use miden_protocol::errors::MasmError;
use miden_testing::assert_transaction_executor_error;

let result = mock_chain.build_transaction(account.id())
    .authenticated_input_note(deposit_note.id()).build()?.execute().await;
assert_transaction_executor_error!(result, MasmError::new("bank not initialized"));
```

### Testing Constraint Violations

For the oversized deposit, initialize first and use 1,000,001 units. The expected assertion is `deposit limit exceeded`. Run the companion test directly.

```bash
cargo test --locked -p integration --test deposit_test deposit_exceeds_max_should_fail
```

## Complete Test Example

This shorter version of the [counter test](../../get-started/your-first-smart-contract/test.md) checks one increment. Try it in a fresh copy of the counter workspace. It uses that project's integration crate and storage helpers.

```rust title="integration/tests/counter_test.rs"
use anyhow::Context;
use integration::{
    helpers::{counter_storage_slot, COUNTER_STORAGE_KEY},
    packages::CounterPackages,
};
use miden_protocol::{
    account::{
        auth::AuthScheme, component::InitStorageData, AccountBuilder, AccountComponent,
        AccountType, StorageMapKey,
    },
    crypto::rand::RandomCoin,
    note::NoteScript,
    transaction::RawOutputNote,
    Word,
};
use miden_standards::testing::note::NoteBuilder;
use miden_testing::{AccountState, Auth, MockChain};

#[tokio::test]
async fn counter_test() -> anyhow::Result<()> {
    let mut builder = MockChain::builder();

    let sender = builder.add_existing_wallet(Auth::BasicAuth {
        auth_scheme: AuthScheme::Falcon512Poseidon2,
    })?;

    let packages = CounterPackages::build()?;
    let counter_storage_slot = counter_storage_slot()?;
    let mut init_storage_data = InitStorageData::default();
    init_storage_data.insert_map_entry(
        counter_storage_slot.clone(),
        COUNTER_STORAGE_KEY,
        0_u64,
    )?;

    let counter_component = AccountComponent::from_package(packages.account, &init_storage_data)
        .context("failed to build account component from counter package")?;
    let counter_account = builder.add_account_from_builder(
        Auth::BasicAuth {
            auth_scheme: AuthScheme::Falcon512Poseidon2,
        },
        AccountBuilder::new([3_u8; 32])
            .account_type(AccountType::Public)
            .with_component(counter_component),
        AccountState::Exists,
    )?;

    let mut note_rng = RandomCoin::new(Word::from(
        NoteScript::from_package(&packages.note)
            .context("failed to build note script from package")?
            .root(),
    ));
    let counter_note = NoteBuilder::new(sender.id(), &mut note_rng)
        .package(packages.note)
        .build()
        .context("failed to build counter note from package")?;

    builder.add_output_note(RawOutputNote::Full(counter_note.clone()));
    let mut mock_chain = builder.build()?;

    let transaction = mock_chain
        .build_transaction(counter_account.id())
        .authenticated_input_note(counter_note.id())
        .build()?;
    let executed_transaction = transaction.execute().await?;

    mock_chain.add_pending_executed_transaction(&executed_transaction)?;
    mock_chain.prove_next_block()?;

    let count = mock_chain
        .committed_account(counter_account.id())?
        .storage()
        .get_map_item(
            &counter_storage_slot,
            StorageMapKey::new(COUNTER_STORAGE_KEY),
        )?;

    assert_eq!(count[0].as_canonical_u64(), 1);

    Ok(())
}
```

## Running Tests

From the counter workspace root, run the integration test by name.

```bash title=">_ Terminal"
cargo test --locked -p integration --test counter_test -- --nocapture
```

In either the counter or bank workspace, omit `--test counter_test` to run the full integration suite. For verbose logs, prefix the command with `RUST_LOG=debug`. The generic crate in [Test Project Setup](#test-project-setup) names its test target `my_test` instead.

## Key Takeaways

1. **MockChain Builder Pattern** - Use `MockChain::builder()` to set up test environments
2. **Build Contracts First** - Use `bank_package()` and `script_package()` for Miden Bank, or `CounterPackages::build()` for the counter
3. **Configure Storage Slots** - Match your contract's storage layout when creating accounts
4. **Read Committed State** - After proving a block, use `committed_account()` for updated state
5. **Prove Blocks** - Call `prove_next_block()` after adding executed transactions
6. **Test Failures** - Check the specific assertion that should have failed

## Next Steps

- **[Debugging Guide](./debugging)** - Troubleshoot common issues
- **[Common Pitfalls](./pitfalls)** - Avoid known gotchas
- **[Miden Bank Tutorial](../miden-bank/)** - See testing in action
