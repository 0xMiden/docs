---
sidebar_position: 2
title: Create Your Project
description: Assemble the counter account and increment note, then trace their storage and calls in Miden Assembly.
---

The project contains two Miden Assembly libraries. The first defines procedures that belong to an account. The second runs as a note script and calls those procedures on the account consuming the note.

## Setting Up Your Project

Follow the [Rust project setup](../setup/installation.md#rust-project) to clone the MASM template into a new `counter-project/` directory. If you already created it, start at its root. Check that you have these sources.

```text
counter-project/
├── contracts/
│   ├── counter-account/
│   │   ├── miden-project.toml
│   │   └── counter_account.masm
│   └── increment-note/
│       ├── miden-project.toml
│       └── increment_note.masm
├── integration/
│   ├── Cargo.toml
│   ├── src/
│   │   ├── bin/
│   │   │   ├── assemble.rs
│   │   │   └── increment_count.rs
│   │   ├── funding.rs
│   │   ├── helpers.rs
│   │   ├── lib.rs
│   │   └── packages.rs
│   └── tests/counter_test.rs
├── Cargo.lock
├── Cargo.toml
└── rust-toolchain.toml
```

Open `contracts/` to edit the code the VM will execute. Open `integration/` to change how the host assembles, initializes, deploys or tests that code.

### Project Manifests

Each `miden-project.toml` names a package and tells the assembler which MASM file to read. The account exports procedures under the namespace `counter_account::counter_contract`.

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

The version numbers in this manifest refer to MASM libraries. The native host uses the crates in `Cargo.lock`. For example, `miden-protocol` crate 0.19.0 supplies the MASM library version 0.17.2. The host puts core, protocol and the transaction kernel into an in-memory registry.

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

The relative path lets Miden Verify build the note directly from the account source. The Rust host registers the account package with its storage schema before assembling the note. With dynamic linkage, the assembler records the component dependency and the roots of the procedures the note calls. At execution time the account must provide those procedures. The version alone cannot establish that two packages belong together.

## Building Your Contracts

Run the assembler from the workspace root.

```bash title=">_ Terminal"
cargo run --release --locked --bin assemble
```

Cargo builds the native host. In `integration/src/packages.rs`, `CounterPackages::build()` performs the following steps.

1. Assemble the account from its manifest and MASM source.
2. Attach the storage schema that the Rust client uses to initialize the map. This metadata contributes to the package's dependency commitment.
3. Register the complete account package, then assemble the note against it.
4. Write the two files, read them back and check the note's dependency against the account package.

```text
contracts/target/counter-account.masp
contracts/target/increment-note.masp
```

The command prints both package paths and the note script root. The root identifies the script shared by all increment notes. Each note also has a serial number, so two notes with the same script can have different IDs. Keep both packages together when handing them to a client.

:::tip If assembly fails
Check the `[lib]` paths, the namespace in the note's `use` statement and the versions in both manifests. Run the assembler again after changing either source. If an older account has different procedure roots, deploy the matching component before using the new note.
:::

## Understanding the Counter Account Contract

```text title="contracts/counter-account/counter_account.masm"
use miden::core::sys
use miden::protocol::active_account
use miden::protocol::native_account

const COUNT_MAP = word("counter_account::counter_contract::count_map")
const COUNT_KEY = [0, 0, 0, 1]

#! Read the scalar word at the key shared with the Rust and Web clients.
#! Inputs:  []
#! Outputs: [count, 0, 0, 0]
proc read_count
    push.COUNT_KEY push.COUNT_MAP[0..2]
    # => [slot_id_suffix, slot_id_prefix, COUNT_KEY]
    exec.active_account::get_map_item
end

#! Return the current count, or zero for an empty entry.
#! Inputs:  [pad(16)]
#! Outputs: [count, pad(15)]
@account_procedure
pub proc get_count() -> felt
    exec.read_count
    exec.sys::truncate_stack
end

#! Add one in the field and return the stored count.
#! Inputs:  [pad(16)]
#! Outputs: [count, pad(15)]
@account_procedure
pub proc increment_count() -> felt
    exec.read_count add.1
    # Keep the new scalar below the word consumed by set_map_item.
    dup.0 movdn.4
    # => [count, 0, 0, 0, count, pad(16)]

    push.COUNT_KEY push.COUNT_MAP[0..2]
    exec.native_account::set_map_item
    # => [OLD_VALUE, count, pad(16)]

    dropw exec.sys::truncate_stack
end
```

### Counter Contract Walkthrough

#### Storage Key Strategy

The component uses a storage map with word keys and field element values. A word holds four field elements. The host creates the map using this schema.

```rust title="integration/src/packages.rs"
let map = StorageSlotSchema::map(
    "Counter by key",
    SchemaType::native_word(),
    SchemaType::native_felt(),
);
```

The string in `word("counter_account::counter_contract::count_map")` must match `counter_storage_slot()` in `helpers.rs`. The first two elements of the hash identify the slot. The key selects one entry within that map.

| Quantity | Value |
| --- | --- |
| Key in MASM, Rust and TypeScript | `[0, 0, 0, 1]` |
| Initial entry | `[0, 0, 0, 0]` |
| Entry after one increment | `[1, 0, 0, 0]` |

Stack diagrams put the top item first. When you push a word constant, the assembler puts element zero on top. The client therefore passes the same four elements as `COUNT_KEY`. Reversing them would select a different entry. A zero value has the same representation as an empty map entry.

#### Reading the map

The private `read_count` helper pushes the key and then the two elements of the slot ID. `exec.active_account::get_map_item` consumes those arguments and leaves the value word. The count is on top.

`@account_procedure` marks the public procedures that other programs may call. `get_count` executes the helper in the current context. An account `call` replaces 16 stack elements with 16 results. `exec.sys::truncate_stack` restores that depth, leaving the scalar result on top. `pad(15)` represents the remaining unused elements.

#### Updating the map

`increment_count` adds one to the first element using field arithmetic. `dup.0 movdn.4` keeps a copy below the word being written. The procedure pushes the same key and slot ID, then calls `native_account::set_map_item` in the account context. This returns the **old** word. Dropping it exposes the new count kept below the word.

## Understanding the Increment Note Script

```text title="contracts/increment-note/increment_note.masm"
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

### Increment Note Script Walkthrough

The note imports the account namespace. Its single `@note_script` entry point takes no user inputs. The host supplies a public note with tag zero, no assets and empty note storage.

1. `call.counter_contract::get_count` enters the consuming account and returns the current value.
2. `add.1 loc_store.0` saves the expected count in the local reserved by `@locals(1)`. The next call can replace the top 16 stack elements without losing it.
3. `call.counter_contract::increment_count` writes the new count. The first assertion checks its return value.
4. The final call reads the map again. If it differs from the saved value, the second assertion fails and the transaction cannot commit.

Using `call` here gives the procedure the account context required to write storage. The note cannot update the map directly. Publishing it leaves the count unchanged until the counter consumes it.

## Next Steps

[Deploy Your Contract](./deploy.md) to a local network or [Test Your Contract](./test.md) on MockChain.
