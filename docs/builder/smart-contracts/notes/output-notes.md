---
title: "Output Notes"
sidebar_position: 4
description: "Create output notes, attach assets, add attachments, and compute recipients."
---

# Output Notes

An output note is a payment or message that another transaction can consume. This page builds a one-asset payment with a receipt, then traces how [Miden Bank](../../tutorials/miden-bank/index.md) pays a depositor with a standard Pay-to-ID (P2ID) note.

Stack diagrams put the top element first. Uppercase names represent four-element words.

## Create a note

In an account procedure, `exec.output_note::create` takes `[tag, note_type, RECIPIENT]` and returns `[note_idx]`. The kernel sets the sender to the account creating the note. The tag helps the recipient discover the note. The recipient commitment fixes the conditions for spending it.

Keep the index for subsequent operations in this transaction. It belongs to the output list, separate from the [input indices](./reading-notes.md#input_note--querying-notes-by-index).

Creation requires an account procedure. A note or transaction script can use `call` to invoke the standard wallet's `create_note` procedure if the account exposes it. For P2ID, `miden::standards::notes::p2id::create_output_note` prepares the recipient and makes that call for you.

## Add assets to a note

`exec.output_note::add_asset` consumes `[ASSET_ID, ASSET_VALUE, note_idx]`. It credits the note without debiting a vault. To spend from the account, keep a copy of the two asset words, call `native_account::remove_asset` with the other copy, and discard the returned balance word. Pass the original pair and the index to `add_asset`.

The standard wallet's `move_asset_to_note` combines these steps. Repeat with the same index to include more assets, including a mix of fungible and non-fungible assets, before sealing.

## Seal a completed note

`exec.output_note::seal` consumes `[note_idx]` and freezes the assets and attachments. It requires the native account to be active. Repeating the operation is safe. `exec.output_note::is_sealed` takes the index and returns a Boolean. A later addition to a sealed note fails with `sealed output notes cannot be modified`.

Seal when later code must preserve the final note ID. For example, [PSWAP](../standards/standard-notes.md) seals its payback and any remainder. Put extra assets in another output. A multisig procedure authorized by a lower threshold than the account default should likewise seal the outputs it approves.

## Query output note state

Use `tx::get_num_output_notes` to count the outputs created so far. The following procedures are in [`miden::protocol::output_note`](https://github.com/0xMiden/protocol/blob/v0.19.0/crates/miden-protocol/asm/protocol/src/output_note.masm).

| Procedure | Stack input → output |
| --- | --- |
| `get_assets_info` | `[note_idx] → [ASSETS_COMMITMENT, count]` |
| `get_assets` | `[dest_ptr, note_idx] → [count]` |
| `get_recipient` | `[note_idx] → [RECIPIENT]` |
| `get_metadata` | `[note_idx] → [METADATA]` |
| `get_attachments_commitment` | `[note_idx] → [ATTACHMENTS_COMMITMENT]` |
| `compute_note_id` | `[note_idx] → [NOTE_ID]` |

Check the count before using a fixed buffer. `get_assets` writes eight field elements per asset, the ID followed by the value. The ID returned by `compute_note_id` can change while the note is still being populated.

### Note metadata

`get_metadata` returns the [same encoded header as an input note](./reading-notes.md#note-metadata). It includes attachment schemes. The commitment to the attachments and the data itself are separate reads.

## Note attachments

An attachment carries public auxiliary data. Its scheme tells readers how to interpret it. A scheme alone doesn't validate the contents. Choose the procedure based on where the data is available.

| Procedure | Stack input | What it does |
| --- | --- | --- |
| `add_word_attachment` | `[scheme, DATA, note_idx]` | Hashes one word and inserts it in the advice map. |
| `add_attachment_from_memory` | `[scheme, num_words, ptr, note_idx]` | Hashes the words starting at `ptr` and inserts them in the advice map. |
| `add_attachment` | `[scheme, COMMITMENT, note_idx]` | Uses an existing commitment. The advice map must already contain the raw elements under that key. |

A note accepts up to four attachments, at most 256 words each and 512 words in total. Scheme 0 marks an absent attachment. Scheme 1 means no particular format. The highest valid scheme is 65534.

To read a payload, `output_note::find_attachment` takes `[scheme, note_idx]` and returns `[found, attachment_idx]` for the first matching scheme. Check `found` before using `output_note::write_attachment_to_memory` with `[dest_ptr, attachment_idx, note_idx]`. Reserve space for 256 words if the size is unknown. The procedure verifies the advice data and returns the number of words written.

## Computing a Recipient

The [recipient helpers](https://github.com/0xMiden/protocol/blob/v0.19.0/crates/miden-protocol/asm/protocol/src/note.masm) commit to the payment's serial number, script root and storage. Each `merge` below combines two words with Poseidon2.

```text
serial_hash = merge(SERIAL, [0, 0, 0, 0])
recipient   = merge(merge(serial_hash, SCRIPT_ROOT), STORAGE_COMMITMENT)
```

- `miden::protocol::note::compute_recipient` takes `[SERIAL, SCRIPT_ROOT, STORAGE_COMMITMENT]` and returns the recipient word. This calculation alone supplies no preimages to the host.
- `miden::protocol::note::compute_and_store_recipient` takes `[storage_ptr, count, SERIAL, SCRIPT_ROOT]`. It hashes the field elements at the word-aligned pointer, records them under the storage commitment and inserts the input pairs for all three merges in the advice map. The host can use those entries and the corresponding script to reconstruct the recipient.

Use a fresh random serial for each payment. Notes can share a script root while having different recipients.

## Example: creating and funding a note

This account component sends one asset to a caller-supplied recipient. It attaches a receipt word `[42, 0, 0, 0]` under example scheme 123 and seals the note. The procedure accepts any destination and asset, so the account's authentication policy must authorize the transfer.

For a runnable transfer using the standard wallet, see [Send one asset from a wallet](../transactions/transaction-scripts.md#example-basic-wallet-tx-script).

```masm title="sender.masm"
use miden::core::sys
use miden::protocol::native_account
use miden::protocol::output_note

#! Inputs:  [tag, type, RECIPIENT, ASSET_ID, ASSET_VALUE, pad(2)]
#! Outputs: [note_idx, pad(15)]
@account_procedure
@locals(1)
pub proc send_asset
    exec.output_note::create
    # [note_idx, ASSET_ID, ASSET_VALUE, ...]
    dup loc_store.0 movdn.8
    # [ASSET_ID, ASSET_VALUE, note_idx, ...]
    dupw.1 dupw.1 exec.native_account::remove_asset dropw
    exec.output_note::add_asset

    loc_load.0 push.0.0.0.42 push.123
    exec.output_note::add_word_attachment
    loc_load.0 exec.output_note::seal

    loc_load.0 exec.sys::truncate_stack
end
```

Local 0 saves the output index for adding the receipt, sealing the note and returning the index to the caller. `movdn.8` puts the index below the two asset words. The two `dupw.1` instructions copy the asset for the vault debit, leaving the original words and the index for `add_asset`.

To call this procedure from a transaction script, push the asset value, asset ID, recipient, note type and tag, in that order. The tag is now on top. With the component linked as `demo::sender`, `call.sender::send_asset` returns the output index. If the caller pushed all 14 elements onto its initial stack, `exec.sys::truncate_stack` from `miden::core::sys` restores the depth to 16 and keeps the index on top.

For a public note, the host also needs the full recipient details. In MockChain, supply the matching note with `.expected_output_note(miden_protocol::transaction::RawOutputNote::Full(note.clone()))` before calling `.build()?` on the transaction builder. If the host can resolve the script, the caller can instead use `note::compute_and_store_recipient` before calling `send_asset`.

## Public and private withdrawals in Miden Bank

Alice deposits 1,000 units and requests 500 back. The [bank](https://github.com/0xMiden/tutorials/tree/5614251ef0337d1576ab5a52086c28abb33d1654/examples/miden-bank) consumes an asset-free **request** and creates a separate **payment**. The Rust host builds the request storage with `integration::bank::withdrawal_storage(owner, asset, serial, visibility)`. The serial argument belongs to the payment. The request has its own serial.

| Request storage positions | Contents |
| --- | --- |
| 0–3 | Amount, zero, encoded faucet suffix and faucet prefix. Use elements 2 and 3 of `asset.to_id_word()` to preserve the asset metadata. |
| 4–7 | Fresh P2ID payment serial |
| 8 | Payment tag from `NoteTag::with_account_target(owner)` |
| 9 | Payment visibility, private `0` or public `1` |
| 10–13 | Standard script root from `Word::from(P2idNote::script_root())` |

The separate [Walnut Playground bank](https://github.com/walnuthq/miden-playground/tree/bcd9ac066f2c2757ecd8c1cb73d3dc17ff461c0a/apps/api/examples/miden-bank) uses four request fields and a raw faucet ID. Its request omits the payment serial, tag and root. Miden Bank expects all 14 elements and keys balances by `[owner_prefix, owner_suffix, asset_id[3], asset_id[2]]`. A four-element request fails with `expected 14 request items`.

### Check the request

The request script reads the 14 elements into 16 locals and checks the exact length. The root starts at an unaligned offset, so it loads the four elements individually. The serial starts at offset 4 and fits one aligned word load.

```masm title="Excerpt from withdraw_request_note.masm"
loc_load.13 loc_load.12 loc_load.11 loc_load.10
procref.p2id::main assert_eqw.err="wrong P2ID script root"

loc_load.9 loc_load.8 padw loc_loadw_le.4
# [SERIAL, tag, type]
```

The request reconstructs the asset and calls `bank_account::withdraw` with `[ASSET_ID, ASSET_VALUE, SERIAL, tag, type, pad(2)]`. The root check catches stale or corrupted data. The account independently selects the payment script.

### Pay the sender

The bank checks the amount and visibility, finds the balance using the active note's sender and debits the ledger. At this point in `withdraw`, the stack starts with `[ID, VALUE, SERIAL, ...]`. Local 0 holds the type and local 1 the tag.

```masm title="Excerpt from bank_account.masm"
dupw.1 dupw.1 exec.native_account::remove_asset dropw
movupw.2 loc_load.0 loc_load.1 exec.active_note::get_sender
# [suffix, prefix, tag, type, SERIAL, ID, VALUE, ...]
dup.1 exec.note_tag::create_account_target dup.3
assert_eq.err="wrong payment tag"
exec.p2id::prepare_note exec.output_note::create
# [index, ID, VALUE, ...]
movdn.8 exec.output_note::add_asset
exec.sys::truncate_stack
```

`p2id::prepare_note` takes `[suffix, prefix, tag, type, SERIAL]`. It uses the linked P2ID root and storage `[sender_suffix, sender_prefix, 0, 0]` with zero salt. It calls `compute_and_store_recipient` and leaves `[tag, type, RECIPIENT]` for `create`. The bank funds the payment and returns without adding a receipt or explicitly sealing it.

### Deliver the payment

The bank sends the payment to Alice, the sender of the withdrawal request. Her wallet can reconstruct the recipient with `P2idNoteStorage::new(owner).into_recipient(serial)` using her account ID and the payment serial.

- **Public payment** — Alice's wallet can retrieve the full note from the network.
- **Private payment** — Alice needs the full note details off chain to consume the payment. A public withdrawal request can still reveal the amount and payment serial. The bank's zero salt offers no additional privacy for the target ID.

In both cases, the P2ID script checks Alice's account ID before transferring the 500 units to her wallet.
