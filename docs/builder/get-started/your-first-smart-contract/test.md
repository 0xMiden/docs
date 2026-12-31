---
sidebar_position: 4
title: Test Your Contract
description: Use MockChain to check the increment note, its failure on a regular wallet and the committed counter after two blocks.
---

# Test Your Contract

In the [deployment](./deploy.md) you published a note and consumed it with the counter account. What happens if a wallet tries to consume that note first? Can the counter still increment twice? Test both cases locally with `MockChain`.

## Test Structure and Organization

The MASM sources live in `contracts/`. The integration test in `integration/tests/counter_test.rs` calls the same assembler as the deployment script. It reads the resulting packages from disk, creates accounts and notes and executes the real note script in the VM.

## Local Testing with MockChain

MockChain lets you put accounts and notes into the initial block and decide when to prove the next block. This test starts with two published notes. You can check their consumption and the resulting account storage without a running node, a key store or test tokens. Use the deployment script to test the separate publication and funding steps over RPC.

## Running the Tests

Run the following command from the root of `counter-project/`. You can run it before deploying. Cargo downloads any missing dependencies on the first run.

```bash title=">_ Terminal"
cargo test --release --locked -p integration --test counter_test -- --nocapture
```

```text title="Expected output"
running 1 test
Verified committed counter value: 1
Verified committed counter value: 2
test counter_test ... ok
```

The test also checks the initial zero and the failed wallet transaction. An unexpected error fails the test even if the wallet leaves the note unspent.

## Understanding the MockChain Test

```rust title="integration/tests/counter_test.rs"
use anyhow::{Context, Result};
use integration::{
    helpers::{counter_storage_slot, COUNTER_STORAGE_KEY},
    packages::CounterPackages,
};
use miden_client::{
    account::{
        component::{BasicWallet, InitStorageData, NoAuth},
        Account, AccountBuilder, AccountComponent, AccountType, StorageMapKey,
    },
    assembly::MastNodeExt,
    errors::TransactionExecutorError,
    transaction::RawOutputNote,
    vm::ExecutionError,
    Word,
};
use miden_standards::testing::note::NoteBuilder;
use miden_testing::{Auth, MockChain};
use rand::{rngs::StdRng, SeedableRng};

fn assert_count(account: &Account, expected: u32) -> Result<()> {
    let slot = counter_storage_slot()?;
    assert_eq!(
        slot.as_str(),
        "counter_account::counter_contract::count_map"
    );
    assert_eq!(COUNTER_STORAGE_KEY, Word::from([0, 0, 0, 1_u32]));
    let read = |key| {
        account
            .storage()
            .get_map_item(&slot, StorageMapKey::new(key))
    };
    assert_eq!(read(COUNTER_STORAGE_KEY)?, Word::from([expected, 0, 0, 0]));
    assert_eq!(read(Word::from([1_u32, 0, 0, 0]))?, Word::empty());
    Ok(())
}

#[tokio::test]
async fn counter_test() -> Result<()> {
    let packages = CounterPackages::build()?;
    let mut storage = InitStorageData::default();
    storage.insert_map_entry(counter_storage_slot()?, COUNTER_STORAGE_KEY, 0_u64)?;
    let component = AccountComponent::from_package(packages.account, &storage)?;

    // Both calls must target procedures of the component used to build this account.
    assert_eq!(component.procedures().count(), 2);
    let linked_root = |name: &str| -> Result<Word> {
        let path = format!("counter_account::counter_contract::{name}");
        let root = component
            .get_procedure_root_by_path(path.as_str())
            .context(path)?;
        assert!(packages
            .note
            .mast_forest()
            .nodes()
            .iter()
            .any(|node| node.is_external() && node.digest() == Word::from(root)));
        Ok(Word::from(root))
    };
    let get_count_root = linked_root("get_count")?;
    linked_root("increment_count")?;
    let entry = packages
        .note
        .manifest
        .exports()
        .find_map(|export| export.as_procedure())
        .context("missing increment note entry point")?;
    assert!(entry.attributes.has("note_script"));
    let note_root = entry.digest;

    let mut builder = MockChain::builder();
    let sender = builder.add_existing_wallet(Auth::basic_falcon())?;
    let counter = AccountBuilder::new([3; 32])
        .account_type(AccountType::Public)
        .with_component(component)
        .with_component(BasicWallet)
        .with_component(NoAuth)
        .build_existing()?;
    let id = counter.id();
    builder.add_account(counter)?;

    let mut rng = StdRng::seed_from_u64(0);
    let mut notes = Vec::new();
    for _ in 0..2 {
        let note = NoteBuilder::new(sender.id(), &mut rng)
            .package(packages.note.clone())
            .tag(0)
            .build()?;
        assert_eq!(Word::from(note.script().root()), note_root);
        builder.add_output_note(RawOutputNote::Full(note.clone()));
        notes.push(note);
    }
    assert_ne!(notes[0].id(), notes[1].id());
    let mut chain = builder.build()?;
    assert_count(chain.committed_account(id)?, 0)?;

    // A wallet without the counter component cannot resolve the note's calls.
    let wrong_account = chain
        .build_transaction(sender)
        .authenticated_input_note(notes[0].id())
        .build()?;
    let error = wrong_account
        .execute()
        .await
        .expect_err("ordinary wallet consumed a counter note");
    assert!(
        matches!(
            error,
            TransactionExecutorError::TransactionProgramExecutionFailed(
                ExecutionError::ProcedureNotFound { root_digest, .. }
            ) if root_digest == get_count_root
        ),
        "unexpected wallet failure: {error:?}"
    );
    assert!(chain.is_note_unspent(&notes[0].nullifier()));

    for (expected, note) in [1, 2].into_iter().zip(notes) {
        assert!(chain.is_note_committed(&note.id()));
        let tx = chain
            .build_transaction(id)
            .authenticated_input_note(note.id())
            .build()?;
        let executed = tx.execute().await?;
        chain.add_pending_executed_transaction(&executed)?;
        chain.prove_next_block()?;
        assert!(chain.is_note_consumed(&note.nullifier()));
        assert_count(chain.committed_account(id)?, expected)?;
        println!("Verified committed counter value: {expected}");
    }
    Ok(())
}
```

## Test Code Walkthrough

### 1. Check the storage layout

`assert_count` reads the named map directly from the account. The key is the word `[0, 0, 0, 1]`. The result is a different word, `[count, 0, 0, 0]`. Checking the reversed key as well catches an easy mistake when translating stack operations to a host read.

### 2. Assemble and link the two packages

`CounterPackages::build()` checks the package dependency. Initialize the map entry to zero and create the component. The test finds both exported procedures by their fully qualified paths and checks that the note references both roots as external nodes. It also checks the `note_script` attribute and compares the entry point digest to each note's actual script root.

### 3. Create the accounts and notes

The sender uses Falcon authentication. The public counter combines the component with `BasicWallet` and `NoAuth`, just as in the deployment. The seeded generator makes the test repeatable and supplies a different serial number for each note. Reusing the first note would attempt to spend it twice.

Add the notes as outputs before building the chain. Read the committed account and check the initial value before executing any transaction.

### 4. Try the wrong account

The sender has a wallet but lacks `get_count`. The first call from the note must fail with `ProcedureNotFound` for exactly that root. The note's nullifier is still unspent, so the counter can consume the same note in the next step.

### 5. Execute and commit

For each note, build a transaction for the counter using its exact note ID. `execute()` runs the note and its assertions. Add the executed transaction to MockChain and call `prove_next_block()` to commit the change. Check that the corresponding nullifier is now spent.

### 6. Verify both committed values

Read the account from the chain after each block. The first note changes the count from zero to one. The second must read that one and store two. If the second check reports one, inspect which key the component reads and confirm you fetched the account after proving the block.

## Next Steps

The counter tracks one value. In the nine-part [Miden Bank](../../tutorials/miden-bank/index.md) tutorial, you'll track balances by depositor and asset, then test deposits and withdrawals on MockChain.

To inspect a deployed counter, see [Read Account Storage](../read-storage.md). For other examples, browse the [tutorials](../../tutorials/index.md). The [reference](../../../reference/index.md) explains the transaction lifecycle.
