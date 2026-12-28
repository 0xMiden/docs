---
title: "Reading Notes"
sidebar_position: 3
description: "Read the active note's data and access input notes by index during transactions."
---

# Reading Notes

A transaction can consume several notes. While each note script runs, that note is **active**. Once all the note scripts finish, the transaction script can still inspect the inputs by index.

| To read… | Use | How to select a note |
| --- | --- | --- |
| The note whose script is running | [`miden::protocol::active_note`](https://github.com/0xMiden/protocol/blob/v0.19.0/crates/miden-protocol/asm/protocol/src/active_note.masm) | Implicit, including in an account procedure called by that script |
| Any input to this transaction | [`miden::protocol::input_note`](https://github.com/0xMiden/protocol/blob/v0.19.0/crates/miden-protocol/asm/protocol/src/input_note.masm) | A zero-based index, including in account code and the transaction script |

An input index identifies a position in this transaction. A note ID identifies the note across transactions. For example, asset 0 of input 1 needs **two** indices. Stack diagrams below put the top element first. An uppercase name such as `ASSET_ID` represents a word of four field elements.

## `active_note` — the executing note

### Storage

The creator chooses the sequence of field elements in note storage. The [recipient](./output-notes.md#computing-a-recipient) commits to that sequence. The consumption-time argument word on the stack is separate.

`exec.active_note::get_storage` takes `[dest_ptr]`, writes the values into memory and returns the item count. When the script expects a fixed layout, use `get_bounded_storage` with `[dest_ptr, maximum]`. It rejects oversized storage before loading it. Check the returned count as well to catch short inputs.

The host supplies the values in the advice map under their storage commitment. The protocol checks the length and hashes the values to verify the commitment. Use a word-aligned destination and reserve space rounded up to a multiple of eight elements for the padded write.

### Assets

Each asset occupies **eight elements** in memory, an ID word followed by a value word. Check the count before copying into a fixed buffer.

| Procedure in `active_note` | Stack input → output | What it reads |
| --- | --- | --- |
| `get_initial_num_assets` | `[] → [count]` | Number of assets at creation |
| `get_initial_assets_info` | `[] → [ASSETS_COMMITMENT, count]` | Original asset list |
| `get_initial_assets` | `[dest_ptr] → [count]` | Copies the original assets to memory |
| `get_asset` | `[asset_index] → [ASSET_ID, ASSET_VALUE]` | Current contents of one slot |

Reading assets leaves them in place. If a note starts with 100 units and you remove 30, `get_initial_assets` still copies 100 and `get_asset` shows 70. Removing the last 70 clears both words in the slot.

`active_note::remove_asset` consumes `[ASSET_ID, ASSET_VALUE]` and returns the **remaining value word**. Keep the original pair for the receiving account. To take everything still present, `remove_all_assets` takes a destination pointer, writes the removed assets there and returns their count.

### Identity and metadata

These reads take no arguments in `active_note`. The same names in `input_note` take `[note_index]`.

| Procedure | Result |
| --- | --- |
| `get_sender` | `[sender_suffix, sender_prefix]` from the metadata |
| `get_recipient` | Commitment to the serial number, script root and storage |
| `get_script_root` | Root of the note script's entry point |
| `get_serial_number` | Serial number word for this note |
| `get_note_id` | ID of the complete note |
| `get_metadata` | Encoded metadata word |
| `get_attachments_commitment` | Commitment to the attachments, or the zero word if absent |

### Note metadata

From the top of the stack, the metadata word contains the sender suffix packed with the note type and version, the sender prefix, the tag and the packed attachment schemes. Use `get_sender` to obtain the unpacked ID. To extract the tag, pass the word to `exec.note::metadata_into_tag` from `miden::protocol::note`.

On the Rust host, `PartialNoteMetadata` holds the sender, type and tag. The full `NoteMetadata` adds attachment headers and the attachments commitment. Its `to_metadata_word()` matches the MASM header.

To read an [attachment](./output-notes.md#note-attachments), pass `[scheme]` to `active_note::find_attachment`. It returns `[found, attachment_idx]` for the first matching scheme. Check `found`, then pass `[dest_ptr, attachment_idx]` to `active_note::write_attachment_to_memory`. This verifies the data from advice and returns the number of words written. Allow space for 256 words if the size is unknown.

## `input_note` — querying notes by index

Valid indices run from zero up to, but excluding, `tx::get_num_input_notes`. The index goes **below** any other arguments. To inspect asset 0 of input 1, use `push.1 push.0 exec.input_note::get_asset`.

| Procedure in `input_note` | Stack input → output |
| --- | --- |
| `get_initial_num_assets` | `[note_index] → [count]` |
| `get_initial_assets_info` | `[note_index] → [ASSETS_COMMITMENT, count]` |
| `get_initial_assets` | `[dest_ptr, note_index] → [count]` |
| `get_asset` | `[asset_index, note_index] → [ASSET_ID, ASSET_VALUE]` |
| `get_storage_info` | `[note_index] → [STORAGE_COMMITMENT, count]` |
| `find_attachment` | `[scheme, note_index] → [found, attachment_idx]` |
| `write_attachment_to_memory` | `[dest_ptr, attachment_idx, note_index] → [num_words]` |

There is no `input_note::get_storage`. To read actual values, place a pointer below the result of `get_storage_info`, check the count and call `active_note::write_storage_to_memory`. Despite its module name, this helper uses the supplied commitment and count. It needs the matching advice entry and works after the active note has finished.

## Examples

These two scripts show how to read the same input at different stages of a transaction. For a complete project that builds and consumes a data-only note, see [MASM Note Scripts](../masm/note-scripts.md).

### Reading storage and inspecting initial assets

This custom note expects two storage elements, `[target_suffix, target_prefix]`, and one asset. The consuming account must expose the standard wallet's `receive_asset` procedure. The first half only inspects the note. The second half transfers the entire original asset and fails if an earlier operation already removed any of it.

```masm title="receive.masm"
use miden::protocol::active_note
use miden::standards::note::note_target
use miden::standards::wallets::basic as wallet

@note_script
@locals(16)
pub proc main()
    dropw
    push.2 locaddr.0 exec.active_note::get_bounded_storage
    eq.2 assert.err="expected a two-element target"
    loc_load.1 loc_load.0
    exec.note_target::assert_active_account_is_target_account

    exec.active_note::get_initial_num_assets
    eq.1 assert.err="expected one asset"
    locaddr.8 exec.active_note::get_initial_assets drop

    padw loc_loadw_le.12 padw loc_loadw_le.8
    # [ASSET_ID, ASSET_VALUE, ...]
    dupw.1 dupw.1 exec.active_note::remove_asset dropw
    call.wallet::receive_asset
    dropw dropw
end
```

Local elements 0–7 hold the padded storage and 8–15 hold the asset. Loading the value first leaves the ID on top. The two `dupw.1` instructions copy both words for `remove_asset`. The following `dropw` discards the remaining value, leaving the original pair for the wallet. The account receives the words on its stack because `call` switches memory contexts.

### Reading input notes in a transaction script

After the note scripts finish, a transaction script can read the sender, storage and original asset of any input with the layout used by `receive.masm`. Pass `[note_index, 0, 0, 0]` as the transaction script argument word. For example, `[1, 0, 0, 0]` selects the second input.

```masm title="inspect.masm"
use miden::protocol::active_note
use miden::protocol::input_note

@transaction_script
@locals(18)
pub proc main()
    dup exec.input_note::get_sender
    loc_store.16 loc_store.17

    locaddr.0 dup.1 exec.input_note::get_storage_info
    # [STORAGE_COMMITMENT, count, dest_ptr, note_index, ...]
    dup.4 eq.2 assert.err="expected two storage elements"
    exec.active_note::write_storage_to_memory

    dup exec.input_note::get_initial_num_assets
    eq.1 assert.err="expected one initial asset"
    locaddr.8 exec.input_note::get_initial_assets drop
end
```

The script keeps the index on the stack until the final read. After `locaddr.0` pushes the destination pointer, `dup.1` copies the index above it for `get_storage_info`.

Before each copy, the script checks that the data fits the expected layout. Locals 0–7 hold the padded storage, 8–15 hold the original asset and 16–17 hold the sender's suffix and prefix. The original asset remains readable even after `receive.masm` transfers it to the wallet.
