---
title: "Note Scripts"
sidebar_position: 1
description: "Write a Miden Assembly note script that calls a counter account and checks the result when the note is consumed."
---

# Note Scripts

Publishing an increment note leaves the counter unchanged. When an account consumes the note, the transaction kernel runs its script. The script calls the account's counter component and checks that the stored count increased by one. If a call or an assertion fails, the transaction cannot commit.

## The note's entry point

A MASM note library exports one procedure marked `@note_script`. The [Quick Start counter](../../get-started/your-first-smart-contract/create.md) uses `pub proc main()`. It needs no application arguments and returns no result to its caller. Three sources of data are available at execution time.

| Source | Who supplies it | How the increment note uses it |
| --- | --- | --- |
| Note storage and assets | The creator fixes them when building the note. A script can read them through `miden::protocol::active_note`. | The template supplies empty storage and no assets. The script doesn't check either property. |
| Note arguments | The consuming transaction can supply one word per note, separate from the transaction script's arguments. The kernel starts each note with `[ARGS, pad(12)]`. | The script ignores the word. Its first account call needs no parameters. |
| Account state | The consuming account exposes procedures through its components. | The note reads and updates the same map entry through two procedures. |

The template creates a public note with tag zero. A tag helps clients discover notes. It doesn't restrict consumption to a particular account ID. To require a specific consumer, commit its ID in storage and [check it in the script](./reading-notes.md#reading-storage-and-inspecting-initial-assets).

## Example: Counter note (cross-component calls)

Here is the complete script from the [counter template](https://github.com/0xMiden/project-template/tree/d179ff9589ba08427fa917d596c4216599731f60). The empty input and output lists in the comments describe its application interface.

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

Stack diagrams put the top element first. Each `call` enters a separate account execution context and replaces the top 16 stack elements. Both procedures take `[pad(16)]` and return `[count, pad(15)]`, where `pad` denotes unused elements.

1. `get_count` reads the value at key `[0, 0, 0, 1]` in `counter_account::counter_contract::count_map`. If the count is 7, `add.1` produces 8 using field arithmetic. `loc_store.0` saves it in the local reserved by `@locals(1)`.
2. `increment_count` writes the updated count in the account context. A copy of 8 left in the call frame could be overwritten. `loc_load.0` retrieves it from the script's local memory and the first assertion compares it with the return value.
3. A procedure could return 8 and still leave 7 in storage. The second `get_count` catches that mistake. Both assertions must pass.

Use `call` to enter the account's procedure. An `exec` runs in the current context, as in the [asset reads](./reading-notes.md#assets) that a note can perform without calling an account component.

## miden-project.toml for note scripts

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

`kind = "note"` selects the library target. The dependency names the **package** `counter-account`. The `use` statement names that package's **namespace** `counter_account::counter_contract`. The sibling account manifest declares dynamic dependencies on `miden-core` 0.36 and `miden-protocol` 0.17.2. These are MASM library versions. The template's Cargo lock pins the Rust protocol crate to 0.19.0 and the assembler to 0.36.7.

In `integration/src/packages.rs`, the native Rust host assembles the account, attaches its storage schema and registers the package before assembling the note. The schema contributes to the package commitment. `CounterPackages::build()` writes and reloads both packages and checks that the note depends on this exact account package. Rebuild them together after changes.

## Requirements for the consuming account

Dynamic linking records the roots of the procedures the script calls. The consuming account must expose those exact roots. For example, an ordinary wallet without the counter component fails on the first call with `ProcedureNotFound` for `get_count`. The note remains unspent. [Run the counter test](../../get-started/your-first-smart-contract/test.md#running-the-tests) to see the counter consume that same note.

The script doesn't restrict the sender or name a target account. The consuming account sets its own authorization policy. The demonstration counter uses `NoAuth`.

## Related

- [Cross-Component Calls](../cross-component-calls.md) covers calls across component boundaries.
- [MASM Note Scripts](../masm/note-scripts.md) shows how a note passes a stored value to an account procedure.
- [Transaction Context](../transactions/transaction-context.md) describes the rest of the transaction.
