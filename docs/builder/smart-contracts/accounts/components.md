---
title: "Components"
sidebar_position: 1
description: "Define a MASM account component, export procedures and initialize named storage from a Rust host."
---

# Components

The [counter](../../get-started/your-first-smart-contract/create.md) has two public operations. A caller can read the count or increment it by one. It cannot choose the map key or write an arbitrary value through this interface. This page builds that boundary from the package manifest, MASM procedures and storage schema.

## Project manifest

Put `miden-project.toml` and `counter_account.masm` in `contracts/counter-account/` in the [Quick Start project](../../get-started/setup/installation.md#rust-project).

```toml title="miden-project.toml"
[package]
name = "counter-account"
version = "0.1.0"

[lib]
path = "counter_account.masm"
kind = "account-component"
namespace = "counter_account::counter_contract"

[dependencies]
miden-core = { version = "0.36", linkage = "dynamic" }
miden-protocol = { version = "0.17.2", linkage = "dynamic" }
```

The package name identifies the dependency. The namespace gives callers the path to its exports. The assembler resolves the dynamic dependencies against the libraries registered by the host. The manifest uses **MASM library versions**. In the template's `Cargo.lock`, the native host uses VM crates 0.36.7 and the protocol crate 0.19.0, which supplies the MASM library 0.17.2.

## Define the procedures

The following three blocks form `counter_account.masm`, in order. Stack diagrams put the top element on the left. A capitalized word such as `COUNT_KEY` occupies four elements.

### Private helper

```masm
use miden::core::sys
use miden::protocol::active_account
use miden::protocol::native_account

const COUNT_MAP = word("counter_account::counter_contract::count_map")
const COUNT_KEY = [0, 0, 0, 1]

proc read_count
    push.COUNT_KEY push.COUNT_MAP[0..2]
    # [slot_id_suffix, slot_id_prefix, COUNT_KEY]
    exec.active_account::get_map_item
    # [count, 0, 0, 0]
end
```

`proc` keeps the helper local to the module. Both public procedures use `exec.read_count` in their own execution context. The helper supplies the key and two elements of the [slot ID](./storage.md). An empty entry returns four zeros.

### Read the count

```masm
# [pad(16)] -> [count, pad(15)]
@account_procedure
pub proc get_count() -> felt
    exec.read_count
    exec.sys::truncate_stack
end
```

`pub proc` exports the procedure from the module. `@account_procedure` includes the export in the callable account interface. An ordinary public library helper without this attribute does not become an account entry point. The kernel uses a separate [`@auth_script` entry point](./authentication.md) to authorize the transaction.

An account `call` takes the top 16 stack elements into a new execution context and returns 16 elements. `pad(n)` denotes unused positions whose values callers must ignore. Here `read_count` pushes a word above the frame. `truncate_stack` keeps the top 16 elements, including the result, and removes the excess below them.

### Increment and return the new value

```masm
# [pad(16)] -> [count, pad(15)]
@account_procedure
pub proc increment_count() -> felt
    exec.read_count add.1
    dup.0 movdn.4
    # [new_count, 0, 0, 0, new_count, ...]
    push.COUNT_KEY push.COUNT_MAP[0..2]
    exec.native_account::set_map_item
    # [OLD_VALUE, new_count, ...]
    dropw exec.sys::truncate_stack
end
```

The write consumes the new word and returns the **previous** one. `dup.0 movdn.4` saves the new count below the word so that `dropw` exposes the correct result. On the first call the old word is zero and the result is `1`. The counter uses field addition. For bounded quantities, check the limit before adding, as in [Miden Bank](../../tutorials/miden-bank/index.md).

## Initialize the component

The name inside `word("…")` identifies storage. The host still needs to create that slot. In the template, `CounterPackages::build()` attaches a schema with word keys and scalar values to the account package **before** linking the note. The schema contributes to the package dependency commitment.

In the template, start a test file at `integration/tests/first_increment.rs`. This helper initializes the map and checks the number of callable procedures.

```rust
use integration::{
    helpers::{counter_storage_slot, COUNTER_STORAGE_KEY},
    packages::CounterPackages,
};
use miden_client::account::{AccountComponent, component::InitStorageData};

fn counter_component() -> anyhow::Result<AccountComponent> {
    let packages = CounterPackages::build()?;
    let mut storage = InitStorageData::default();
    storage.insert_map_entry(counter_storage_slot()?, COUNTER_STORAGE_KEY, 0_u64)?;
    let counter = AccountComponent::from_package(packages.account, &storage)?;
    assert_eq!(counter.procedures().count(), 2);
    Ok(counter)
}
```

Pass the returned component to [`AccountBuilder::with_component`](./introduction.md#composing-an-account). A host can also assemble MASM in memory with `CodeBuilder::compile_component_code` and pass explicit slots to `AccountComponent::new`, as in [MASM account components](../masm/account-components.md). That path supplies the initial storage directly.

## Call an installed procedure

The increment note imports `counter_account::counter_contract` and links to the account package. Save this transaction script next to the Rust test. It uses the same interface on a fresh counter.

```masm title="integration/tests/first_increment.masm"
use counter_account::counter_contract

@transaction_script
pub proc main
    dropw
    call.counter_contract::increment_count
    push.1 assert_eq.err="expected the first increment"
    call.counter_contract::get_count
    push.1 assert_eq.err="increment was not stored"
end
```

The script ignores its argument word. Both calls take no data, so they can reuse the VM's padded stack. Save any value needed across a call in a local or below the 16-element frame. See [Cross-Component Calls](../cross-component-calls.md) for examples with arguments.

Append this test to `first_increment.rs`. The host links the script to the package and installs the component on an account with a test signer. The assertions inside the script check the return value and the stored count during execution.

```rust
use miden_standards::code_builder::CodeBuilder;
use miden_testing::{Auth, MockChain};

#[tokio::test]
async fn first_increment() -> anyhow::Result<()> {
    let counter = counter_component()?;
    let script = CodeBuilder::default()
        .with_dynamically_linked_package(counter.component_code())?
        .compile_tx_script(include_str!("first_increment.masm"))?;

    let mut builder = MockChain::builder();
    let account = builder.add_existing_account_from_components(Auth::basic_falcon(), [counter])?;
    let chain = builder.build()?;
    chain.build_transaction(account.id())
        .tx_script(script)
        .build()?
        .execute()
        .await?;
    Ok(())
}
```

From the template root, run `cargo test --locked -p integration --test first_increment`. The test executes locally. To check the state after block inclusion, follow [Testing MASM with MockChain](../masm/testing-mockchain.md).

Linking resolves procedure roots. The account must also expose those roots. Run the same script on a plain wallet and the first call fails with `ProcedureNotFound`. On a counter already at `1`, the first assertion fails and the attempted increment cannot commit.

An account combines the procedures of all its components. It needs one authentication procedure and at least one ordinary procedure, with at most 256 distinct roots in total. Check the whole interface for alternative ways to change protected state. [Account code upgrades](./account-operations.md#upgrade-account-code) replace the complete code and must preserve the storage layout.
