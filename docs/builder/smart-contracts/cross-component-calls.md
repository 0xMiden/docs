---
title: "Cross-Component Calls"
sidebar_position: 5.5
description: "Call methods across account components and from note scripts."
---

# Cross-Component Calls

A note can call procedures on the account that consumes it. Two [components](./accounts/components.md) on that account can also call each other's exported procedures. In both cases the caller needs to know which procedure to invoke and what to put on the stack.

The [Quick Start counter](../get-started/your-first-smart-contract/create.md) illustrates both sides of the interface. The counter exposes two procedures. An increment note calls them and checks what changed.

## How it works

The note names the **package** in its manifest, imports the **namespace** in MASM and calls an **exported procedure**. Follow `get_count` from the dependency to the call.

```text
counter-account                              package in miden-project.toml
  └── counter_account::counter_contract      namespace imported with use
        └── get_count                        procedure exported by the counter
              ↑
        call.counter_contract::get_count     instruction in the note
```

The counter marks both exports with `@account_procedure`.

| Export | Input | Output | Effect |
| --- | --- | --- | --- |
| `pub proc get_count() -> felt` | `[pad(16)]` | `[count, pad(15)]` | Reads the current count |
| `pub proc increment_count() -> felt` | `[pad(16)]` | `[count, pad(15)]` | Adds one in the field, stores it and returns the new count |

Both procedures use `exec.read_count` to run a private helper in their own execution context. It reads the key `[0, 0, 0, 1]` from `counter_account::counter_contract::count_map` and leaves `[count, 0, 0, 0]`. Only `increment_count` writes to the map.

## Calling the native account {#using-note-macros-recommended}

The [increment note](#example-counter-note-calling-counter-contract) imports the component namespace with `use counter_account::counter_contract`. Its first instruction, `call.counter_contract::get_count`, enters a new context with the top 16 stack elements. On return, 16 results replace those elements. `pad(n)` marks unused positions. The caller must save anything it needs across the call in its own locals or below those 16 positions.

The **native account** is the account executing the transaction. When it consumes the note, it must expose the procedure roots the note calls. The note supplies no account ID here. Any compatible account that authorizes the transaction can consume this note. To restrict consumption to a particular account, the script must also check its ID.

The consuming transaction supplies a word called `NOTE_ARGS`. The increment note ignores it. Another note might use it for an expected count and abort if the actual count differs. Save any arguments you need after the first `call` in locals.

The consumer can choose any ID in `NOTE_ARGS`. To enforce a restriction set by the **creator**, store the target ID in the [note's storage](./notes/note-scripts.md) when creating the note and compare it with the consuming account's ID in the script.

A second component on the same account can use the same call. For example, link the counter when assembling this separate component and install both on the account.

```masm title="reader.masm"
use counter_account::counter_contract

# Inputs:  [expected, pad(15)]
# Outputs: [pad(16)]
@account_procedure
@locals(1)
pub proc require_count(expected: felt)
    loc_store.0
    call.counter_contract::get_count
    loc_load.0 assert_eq.err="unexpected native count"
end
```

With a count of `17`, passing `17` succeeds and `18` triggers `unexpected native count`. The caller saves the expected value in its own local before entering the counter's context.

## Calling foreign accounts

A note script, transaction script or account procedure can read another account through **foreign procedure invocation** (FPI). For example, a wallet can read the counter. The wallet remains the native account. During the call the counter is the **active account**, so `active_account::get_map_item` reads the counter's map. Only the native account can change its own state.

This transaction script accepts `[counter_suffix, counter_prefix, expected, 0]`. It checks the count at the transaction's reference block.

```masm title="read_counter.masm"
use counter_account::counter_contract
use miden::protocol::tx

# Inputs:  [counter_suffix, counter_prefix, expected, 0]
# Outputs: []
@transaction_script
@locals(3)
pub proc main
    loc_store.0 loc_store.1 loc_store.2 drop

    padw padw padw padw
    procref.counter_contract::get_count
    loc_load.1 loc_load.0
    # => [suffix, prefix, PROCEDURE_ROOT, pad(16), ...]
    exec.tx::execute_foreign_procedure
    # => [count, pad(15), ...]
    loc_load.2 assert_eq.err="unexpected foreign count"
    dropw dropw dropw drop drop drop
end
```

`procref` pushes the four-element root of `get_count`. Loading the prefix first puts the suffix on top. FPI consumes the ID, root and 16 inputs, then returns 16 elements. After the assertion, the script drops the remaining 15.

When assembling the script, link the same counter component. The host supplies the foreign account and its witness separately.

Run this excerpt inside an async [MockChain test](./masm/testing-mockchain.md) returning `anyhow::Result<()>` with `miden-protocol`, `miden-standards` and `miden-testing` 0.19.0. It assumes a committed public counter with ID `id` and count `2`, its `component`, and a distinct signed `wallet` on `chain`. Save the MASM next to the Rust test file.

To use the [Quick Start counter test](../get-started/your-first-smart-contract/test.md#running-the-tests), save `read_counter.masm` in `integration/tests/` and edit `counter_test.rs`:

1. Build the counter with `.with_component(component.clone())` to keep the component for the script.
2. In the failed wallet transaction, use `.build_transaction(sender.id())` to keep `sender` available.
3. After the loop commits both increments, insert `let wallet = sender;` and the code below before `Ok(())`. Run the test again to check that the wallet reads `2`.

```rust
use miden_protocol::{Felt, Word};
use miden_standards::code_builder::CodeBuilder;

let script = CodeBuilder::default()
    .with_dynamically_linked_package(component.component_code())?
    .compile_tx_script(include_str!("read_counter.masm"))?;
let inputs = chain.get_foreign_account_inputs(id)?;
let args = Word::new([id.suffix(), id.prefix().as_felt(), Felt::from(2u32), Felt::ZERO]);
let executed = chain
    .build_transaction(wallet.id())
    .foreign_accounts([inputs])
    .tx_script(script)
    .tx_script_args(args)
    .build()?
    .execute()
    .await?;
assert_eq!(executed.final_account().id(), wallet.id());
```

Try each change separately with the same committed counter.

| Change | Result |
| --- | --- |
| Pass `3` as the expected count | The script fails with `unexpected foreign count`. |
| Omit `.foreign_accounts([inputs])` | MockChain reports `failed to find foreign account` for the counter ID. |
| Use `increment_count` in `procref` | The write fails with `the active account is not native`. The counter stays at `2`. |

The caller selects both the target ID and the expected value in this example. An account that relies on a specific oracle must bind the trusted ID and enforce its own rule.

:::warning Reference block
An FPI read can be stale by the time the transaction is included. This counter tolerates that. For security-sensitive mutable data, the foreign procedure must bound the age of the reference block with `tx::update_expiration_block_delta`. The native account can impose a tighter bound. A caller can omit a check that lives only in a transaction script. See [transaction expiry](./masm/transaction-scripts.md).
:::

## Project manifest configuration

### 1. Package dependency

The account manifest sets the namespace used by the note. The package name uses a hyphen, while the namespace uses underscores.

```toml title="contracts/counter-account/miden-project.toml"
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

These versions select MASM libraries. In the template's Cargo lockfile, the Rust crate `miden-protocol` 0.19.0 supplies the MASM library at version 0.17.2. The assembler and VM are 0.36.7.

### 2. Link the exported procedures {#2-generated-wit-dependency}

The note declares a dynamic dependency on the account. The assembler resolves names to procedure roots and records external references to those roots. The note uses the exports of the assembled package directly.

The Rust host assembles the account, attaches the storage schema and registers the resulting package before assembling the note. The schema contributes to the dependency commitment. Build the two packages together after changes, even when the version string stays the same. Linking the package does not install its procedures on a wallet.

### Complete example

```toml title="contracts/increment-note/miden-project.toml"
[package]
name = "increment-note"
version = "0.1.0"

[lib]
path = "increment_note.masm"
kind = "note"
namespace = "increment_note"

[dependencies]
counter-account = { path = "../counter-account", version = "=0.1.0", linkage = "dynamic" }
```

The path is relative to the note package. The note uses `counter_account::counter_contract` in its MASM source and `counter-account` in the manifest.

## Example: Counter note calling counter contract

Here is the complete call sequence from the template.

```masm title="contracts/increment-note/increment_note.masm"
use counter_account::counter_contract

const ERR_INCREMENT = "increment_count must return the next count"
const ERR_STORAGE = "get_count must return the updated count"

#! Consume this note on a counter account. Check both the return value
#! and the new map entry against the count observed before the write.
#! Inputs:  []
#! Outputs: []
@note_script
@locals(1)
pub proc main()
    call.counter_contract::get_count
    add.1 loc_store.0
    # The next call replaces the top 16 elements. Local 0 holds the expected count.

    call.counter_contract::increment_count
    loc_load.0 assert_eq.err=ERR_INCREMENT

    call.counter_contract::get_count
    loc_load.0 assert_eq.err=ERR_STORAGE
end
```

Suppose the first call returns `1`. The note adds one and saves `2` in local 0. The next call replaces the stack frame, but the local survives. The first assertion checks that `increment_count` **returned** `2`. The second calls `get_count` again to check that the account **stored** `2`. If either check fails, the transaction cannot commit.

The [counter test](../get-started/your-first-smart-contract/test.md) first tries to consume the note with a wallet that lacks the component. It expects `ProcedureNotFound` for the root of `get_count` and checks that the note remains unspent. The counter then consumes two distinct notes in successive blocks. The committed count goes from `0` to `1` to `2`.

## When to use which pattern

| Operation | Mechanism |
| --- | --- |
| Run a helper in the current context | `exec.read_count` inside the counter |
| Invoke another component on the same account | `call.counter_contract::get_count` from `require_count` |
| Read or update the consuming account from a note | `call.counter_contract::get_count` or `call.counter_contract::increment_count` |
| Call several components on one account from a script | Declare each package dependency, import its namespace and check that the account exposes every procedure root the script calls |
| Read a different account at the reference block | `procref` and `exec.tx::execute_foreign_procedure` with foreign account inputs |
| Request a change to another account | Send a note for that account to consume in its own transaction |
