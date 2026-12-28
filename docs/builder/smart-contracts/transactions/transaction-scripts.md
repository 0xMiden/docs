---
title: "Transaction Scripts"
sidebar_position: 3
description: "Write a MASM transaction script that reads verified advice and calls a wallet to create and fund an output note."
---

# Transaction Scripts

A transaction script runs once, after all input note scripts and before account authentication. It can act on the combined results of several notes, call account procedures or set an expiration limit. A transaction can also run without a script. Put rules that must apply to every spend in the account's own procedures or authentication policy.

## Entry point and argument word {#tx_script-signature}

Export a procedure marked `@transaction_script` from a MASM library. The script starts with a 16-element operand stack. The top word (`TX_SCRIPT_ARGS`) holds the argument, with its first element on top. A script that ignores the argument can discard it with `dropw`.

The stack can grow during execution, but its depth must be 16 when the script returns. The VM pads the stack back to 16 as you drop elements. Remove any extra values before returning. The kernel then discards the four remaining words.

| Task | How it works |
| --- | --- |
| Read transaction data | Use `exec` with the [protocol's transaction procedures](./transaction-context.md). |
| Change account state | Use `call` to enter a procedure installed on the executing account. Each call takes and returns a 16-element stack frame. |
| Supply more than four elements | Pass a commitment as the argument word and provide the data in the [advice map](./advice-provider.md). |

`TransactionScript::from_package` looks for exactly one exported procedure with `@transaction_script`. The name `main` is a convention. A [standalone VM program](../masm/first-project.md) uses `begin … end` and produces an executable package, which this loader rejects.

## miden-project.toml

For a project build, put this manifest next to `send.masm`. The Rust host registers the core, protocol, transaction kernel and standards packages and assembles the library target into a `.masp` file. The manifest lists the three libraries the script imports directly. The protocol library depends on the transaction kernel.

The manifest versions identify the embedded MASM libraries. The protocol and standards crates at 0.19.0 supply MASM packages at 0.17.2. The VM's `miden-core-lib` crate at 0.36.7 supplies the `miden-core` MASM package at 0.36.3, which satisfies the `"0.36"` requirement.

```toml title="miden-project.toml"
[package]
name = "wallet-send"
version = "0.1.0"

[lib]
kind = "tx-script"
namespace = "wallet_send"
path = "send.masm"

[dependencies]
miden-core = { version = "0.36", linkage = "dynamic" }
miden-protocol = { version = "0.17.2", linkage = "dynamic" }
miden-standards = { version = "0.17.2", linkage = "dynamic" }
```

The [counter project](../../get-started/your-first-smart-contract/create.md#building-your-contracts) shows how the host registers dependencies. The test below uses a shorter route. `CodeBuilder::compile_tx_script` assembles the same source directly with the standard libraries linked, without reading the manifest.

## Send one asset from a wallet {#example-basic-wallet-tx-script}

The host prepares a private pay-to-ID (P2ID) note. The script asks the account's `BasicWallet` component to create the note and move one asset from its vault. Only account code can invoke `output_note::create` directly.

This example uses a custom 16-element record for one note. The standard `send_notes` scripts use a different format.

| Element offsets | Contents |
| --- | --- |
| 0, 1 | Tag and note type (private `0` or public `1`) |
| 2–5 | Recipient digest |
| 6–9 | Asset ID word |
| 10–13 | Asset value word |
| 14, 15 | Two zeros, included in the hash |

```masm title="send.masm"
use miden::core::mem
use miden::protocol::output_note
use miden::standards::wallets::basic as wallet

@transaction_script
@locals(1)
pub proc main
    # The argument word is the commitment to the record.
    adv.push_mapvaln adv_push
    eq.16 assert.err="expected 16 elements"
    push.0.4 exec.mem::pipe_preimage_to_memory drop
    mem_load.14 assertz.err="nonzero padding"
    mem_load.15 assertz.err="nonzero padding"

    # Load the recipient, then the type and tag.
    mem_load.5 mem_load.4 mem_load.3 mem_load.2
    mem_load.1 dup u32assert u32lte.1 assert.err="invalid note type"
    mem_load.0 u32assert
    # [tag, note_type, RECIPIENT, pad(10)]
    call.wallet::create_note
    # [note_idx, pad(15)]
    loc_store.0
    dropw dropw dropw drop drop drop

    # Load the asset value, then the ID, above the note index.
    loc_load.0
    mem_load.13 mem_load.12 mem_load.11 mem_load.10
    mem_load.9 mem_load.8 mem_load.7 mem_load.6
    # [ASSET_ID, ASSET_VALUE, note_idx, pad(7)]
    call.wallet::move_asset_to_note
    dropw dropw dropw dropw

    loc_load.0 exec.output_note::seal
end
```

### Walkthrough

1. `adv.push_mapvaln` looks up the argument word. `adv_push` moves the element count onto the operand stack. Require exactly 16 elements, then copy four words to memory starting at address 0 and verify their Poseidon2 hash against the argument.
2. The recipient and asset words start at offsets 2, 6 and 10. These addresses are unaligned for word loads. Reading individual elements in descending address order puts the first element of each field on top.
3. `call.wallet::create_note` switches to the wallet's memory context. The stack comments show the 16 elements visible to each call. The VM saves any deeper elements and restores them on return. `loc_store.0` saves the returned note index before the script drops the 15 remaining elements of the frame.
4. `call.wallet::move_asset_to_note` debits the vault and attaches the asset to that index. Insufficient funds abort the whole transaction, including note creation. On success, the call returns 16 unused elements. Four `dropw` instructions discard that frame and bring the stack back to its minimum depth.
5. The script reloads the index and [seals the output](../notes/output-notes.md) so later code cannot change its assets or attachments.

### Prepare the inputs and test the transfer

Use a local copy of `tests/masm/transaction-lab` from the [MASM transaction script guide](../masm/transaction-scripts.md#run-the-example). Keep its `Cargo.toml` and `Cargo.lock`. Put `send.masm` at the project root and add this test. The fixed serial number is for testing only. Use fresh randomness for each real note and deliver private note details to the recipient offchain.

```rust title="tests/send.rs"
use miden_protocol::{
    Felt, Hasher, Word,
    asset::FungibleAsset,
    note::{Note, NoteType},
};
use miden_standards::{code_builder::CodeBuilder, note::P2idNote};
use miden_testing::{Auth, MockChain};

#[tokio::test]
async fn send_one_asset() -> anyhow::Result<()> {
    let asset = FungibleAsset::mock(25);
    let mut builder = MockChain::builder().verification_base_fee(0);
    let wallet = builder.add_existing_wallet_with_assets(Auth::basic_falcon(), [asset])?;
    let target = builder.add_existing_wallet(Auth::basic_falcon())?;
    let chain = builder.build()?;
    let note: Note = P2idNote::builder()
        .sender(wallet.id())
        .target(target.id())
        .asset(asset)
        .note_type(NoteType::Private)
        .serial_number(Word::from([1u32, 2, 3, 4]))
        .build()?
        .into();

    let mut data = vec![
        Felt::from(u32::from(note.metadata().tag())),
        Felt::from(note.metadata().note_type().as_u8()),
    ];
    data.extend_from_slice(note.recipient().digest().as_elements());
    data.extend(asset.as_elements());
    data.extend([Felt::ZERO, Felt::ZERO]);
    let key = Hasher::hash_elements(&data);
    let script = CodeBuilder::default().compile_tx_script(include_str!("../send.masm"))?;
    let executed = chain
        .build_transaction(wallet.id())
        .tx_script(script)
        .tx_script_args(key)
        .add_advice_map_entry(key, data)
        .build()?
        .execute()
        .await?;

    assert_eq!(executed.output_notes().num_notes(), 1);
    let output = executed.output_notes().get_note(0);
    assert_eq!(output.id(), note.id());
    assert_eq!(output.metadata(), note.metadata());
    assert_eq!(output.assets().as_slice(), &[asset]);
    let mut updated = wallet;
    updated.apply_patch(executed.account_patch())?;
    assert_eq!(updated.vault().get_balance(asset.id())?.as_u64(), 0);
    Ok(())
}
```

Run `cargo +1.98.1 test --locked --test send`. With fees set to zero, the only output is the payment note for 25 units. Applying the patch to a local copy shows the new balance without committing a block. On a fee-paying network, authentication can create a separate fee note.

For a public payment, change `NoteType::Private` to `NoteType::Public` and add `.expected_output_note(miden_protocol::transaction::RawOutputNote::Full(note.clone()))` before `.build()?` on the transaction builder. This supplies the recipient details needed to reconstruct the public note from its digest.

To test a failure, remove one padding element **before** hashing. Execution stops at `expected 16 elements`. Instead, change an element **after** hashing and keep the original key. The length check passes, but the commitment check fails before either wallet call.

## Related

- [Advice Provider](./advice-provider.md) explains the order of the values on both stacks.
- [Cross-Component Calls](../cross-component-calls.md) covers linking and invoking account procedures.
- [Reading Notes](../notes/reading-notes.md) shows how to inspect input notes by index.
