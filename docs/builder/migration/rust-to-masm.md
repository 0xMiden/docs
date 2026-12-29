---
title: Migrate a v0.19 Rust contract to MASM
description: "Port a Rust counter and its increment note to Miden Assembly, rebuild both packages and check the committed state on MockChain."
---

# Migrate a v0.19 Rust contract to MASM

This guide ports the [v0.19 Rust counter](versioned_docs/version-0.19/builder/get-started/your-first-smart-contract/create.md#understanding-the-counter-account-contract) and its increment note to Miden Assembly (MASM). Keep Rust for the native client, package assembly and integration tests. If you only need to upgrade a v0.18 client, follow the [v0.19 migration guide](./index.md#quick-upgrade).

This exercise checks the counter's storage and increment behavior on a new MockChain account. Deployed accounts and outstanding notes stay unchanged.

:::caution Test account only
The v0.19 MockChain test uses `BasicAuth` for the counter. This MASM test uses `BasicWallet` and `NoAuth`, so anyone can act on the counter and spend its assets. See the [signed counter example](../smart-contracts/accounts/introduction.md#composing-an-account) for a version that requires the owner's signature.
:::

## 1. Capture the old behavior

Run the [original test](versioned_docs/version-0.19/builder/get-started/your-first-smart-contract/test.md#running-the-tests) in your existing v0.19 workspace. Keep its lockfiles, manifests, generated interfaces and matching `.masp` files. Record the exported procedure roots, note script root, authentication policy and storage layout. Save at least one successful transition and one expected failure for each operation you port.

For the counter, start at zero, consume one increment note and read one from the committed account. The note checks the final value by calling the getter again. Preserve that check even if the increment procedure also returns one.

Set up the [pinned MASM project](../get-started/setup/installation.md#rust-project) in a **separate directory**. Use its Rust 1.100.1 host, `Cargo.lock` and `integration/` code for the commands below.

## 2. Replace the guest crates and generated interfaces

The pinned project already includes both MASM manifests. If you are porting your own copy of the v0.19 counter, replace each `miden-project.toml` with the corresponding [complete manifest](../get-started/your-first-smart-contract/create.md#project-manifests). Each `[lib]` section now points to a MASM file and names its module.

| Package | `kind` | `path` | `namespace` |
| --- | --- | --- | --- |
| `counter-account` | `account-component` | `counter_account.masm` | `counter_account::counter_contract` |
| `increment-note` | `note` | `increment_note.masm` | `increment_note` |

The account declares dynamic dependencies on `miden-core` (`0.36`) and `miden-protocol` (`0.17.2`). These identify MASM libraries. The protocol **crate** in the host is `0.19.0`.

The v0.19 note already lists `counter-account`. Its new manifest replaces the entire `[dependencies]` section with this single dependency.

```toml
[dependencies]
counter-account = { path = "../counter-account", version = "=0.1.0", linkage = "dynamic" }
```

| Rust guest code | MASM equivalent |
| --- | --- |
| `#[component]` trait and `#[account_procedure]` methods | Export each callable procedure with `@account_procedure` and `pub proc`. Keep helpers private. |
| `#[component_storage]` and `#[storage]` | Use named slots in MASM and attach the matching storage schema in the host. |
| `#[account(counter_account::CounterContract)]` | Import `counter_account::counter_contract` and call its procedures on the consuming account. |
| `#[note]` and `#[note_script]` | Export a single `@note_script` entry point in the note library. |
| Optional `#[tx_script]` | Use a `tx-script` library with one `@transaction_script` export. Check the [argument word and stack rules](../smart-contracts/transactions/transaction-scripts.md#tx_script-signature). The counter needs no transaction script. |

## 3. Preserve storage and the call interface

The Rust `StorageMap<Word, Felt>` uses the slot `counter_account::counter_contract::count_map`, key `[0, 0, 0, 1]` and value `[count, 0, 0, 0]`. Match the [slot and key](../get-started/your-first-smart-contract/create.md#storage-key-strategy) in the host, MASM and any Web client. Reversing the key selects a different entry.

In the [complete component](../get-started/your-first-smart-contract/create.md#understanding-the-counter-account-contract), `read_count` reads the value word. The getter wraps it as an account procedure.

```masm
@account_procedure
pub proc get_count() -> felt
    exec.read_count
    exec.sys::truncate_stack
end
```

Both `get_count` and `increment_count` take no user arguments. An account call replaces 16 stack elements with 16 results, with the count on top. In `increment_count`, use `add.1` for field addition. Keep a copy of the new count before `exec.native_account::set_map_item`, which returns the **old** word. Drop that word and restore the stack depth.

In the [increment note](../get-started/your-first-smart-contract/create.md#understanding-the-increment-note-script), use `call` to enter the account context. Reserve one local with `@locals(1)` so the expected value survives the next call. The body checks both the returned value and the stored value.

```masm
    call.counter_contract::get_count
    add.1 loc_store.0
    # The next call replaces the top 16 elements. Local 0 holds the expected count.

    call.counter_contract::increment_count
    loc_load.0 assert_eq.err=ERR_INCREMENT

    call.counter_contract::get_count
    loc_load.0 assert_eq.err=ERR_STORAGE
```

## 4. Rebuild and check the package pair

From the MASM workspace root, run the [native assembler host](../get-started/your-first-smart-contract/create.md#building-your-contracts).

```bash
cargo run --release --locked --bin assemble
```

`CounterPackages::build()` in `integration/src/packages.rs` assembles the account, attaches the slot schema and registers the resulting package before assembling the note. Order matters because the schema contributes to the dependency commitment. The host writes and reloads `contracts/target/counter-account.masp` and `contracts/target/increment-note.masp` and checks the dependency.

Record the printed **note script root**. Individual notes can share this root and have different IDs. Check the **procedure roots** that the note calls against those on the target account. Matching names and package versions alone cannot establish compatibility.

## 5. Check the committed state on MockChain

Run the [counter integration test](../get-started/your-first-smart-contract/test.md#running-the-tests) from the same directory. It needs no node or funding.

```bash
cargo test --release --locked -p integration --test counter_test -- --nocapture
```

- A wallet missing `get_count` must fail with `ProcedureNotFound` for that procedure. The note must remain unspent. This checks for a missing procedure. Test authorization separately.
- Consume that note on the counter and commit a block. Check the spent nullifier and the stored count of one. Repeat with a distinct note and expect two. The reversed key `[1, 0, 0, 0]` must stay empty.
- Before deploying, replace `NoAuth` with your application's authentication policy and test that unauthorized actions fail.

## Before switching clients

Rebuild and distribute both packages together. Review cached code, hard-coded roots and any [network account allowlist](../smart-contracts/accounts/network-accounts.md) that accepts note scripts. Test outstanding notes against the proposed account code. If a required root changes, keep the old path available for those notes or plan a separate transition. Copying the new packages into a client cannot update an existing account's code or storage.
