---
title: "Advice Provider"
sidebar_position: 5
description: "Reading and writing the advice map, loading preimages, and requesting Falcon signatures in Miden transactions."
---

# Advice Provider

The host supplies auxiliary data to the VM through the advice provider. The **advice map** associates a four-element key with a list of field elements (`Word → Vec<Felt>` in Rust). The **advice stack** holds values waiting to be read. MASM instructions can transfer them to the **operand stack** or copy them into memory.

For example, the [wallet transaction script](./transaction-scripts.md#example-basic-wallet-tx-script) receives just one argument word. The host uses that word as the key for a 16-element record containing the payment details.

## Trust model and data integrity

### Unverified stack push (caller must verify)

A lookup supplies whatever value the host associated with the key. Even if the key looks like a hash, the lookup alone establishes no relationship between the key and the value. Check the length before allocating space or reading fields.

### Verify the preimage against a commitment {#commitment-verified-loading-safe}

A preimage is the data that produced a hash. `miden::core::mem::pipe_preimage_to_memory` hashes the words it reads and asserts that the result matches the supplied commitment. A change to even one padding element invalidates the check.

The source of the commitment matters. If a caller chooses both the record and its hash, the check establishes that they agree. To enforce a specific payment, compare against a commitment from trusted account or note storage, or have the account authorize the resulting transfer.

## Reading from the advice map

### Look up the key and read the length {#adv_push_mapvaln}

The next two fragments run consecutively in a procedure with `use miden::core::mem` at module scope. Start with `[KEY]` on the operand stack. In both stacks, the top is on the left.

```masm
adv.push_mapvaln
# Operand: [KEY]
# Advice:  [16, tag, note_type, ...]
adv_push
# Operand: [16, KEY]
# Advice:  [tag, note_type, ...]
eq.16 assert.err="expected 16 elements"
```

`adv.push_mapvaln` copies the entry to the advice stack with its length in **field elements** first. `adv.push_mapval` omits the length. Both preserve the key on the operand stack and fail if it is missing from the map. `adv_push` moves one element from the advice stack to the operand stack.

### Load and check the words {#adv_load_preimage}

```masm
push.0.4
# Operand: [num_words = 4, destination = 0, KEY]
exec.mem::pipe_preimage_to_memory
# Operand: [end_ptr = 16]
drop
```

The procedure consumes the payload already on the advice stack. It writes the fields in host order to addresses 0 through 15, with the tag at 0 and note type at 1. Its return value is the first address after the data. A hash mismatch stops execution with `pipe_preimage_to_memory: COMMITMENT does not match`.

Keep the lookup and its reads together. A second lookup pushes its own values above any unread data. In a note script, you can read the argument preimage first and then load note storage into a separate memory range. You can also reverse those two complete operations. Finish each read and keep track of which commitment is on the operand stack.

### Pass structured data to a transaction script {#pattern-passing-structured-data-to-a-transaction-script}

For the wallet transfer, the host hashes the entire record, including padding, with `Hasher::hash_elements(&data)`. It passes the hash with `.tx_script_args(key)` and the record with `.add_advice_map_entry(key, data)` on the transaction builder returned by `chain.build_transaction(wallet.id())`. The [complete Rust test](./transaction-scripts.md#prepare-the-inputs-and-test-the-transfer) shows how the host encodes the asset ID before its value and checks the resulting note.

For a fixed record, checking only divisibility by four would also accept a truncated 12-element record. If the format actually allows one to four words, use a bounded variable-length reader instead.

```masm
use miden::core::mem

# Input: [KEY]. Writes to [0, end_ptr). Output: [end_ptr].
proc read_words
    adv.push_mapvaln adv_push u32assert
    dup neq.0 assert.err="empty record"
    dup u32lte.16 assert.err="record too long"
    u32divmod.4
    # [remainder, num_words, KEY]
    assertz.err="incomplete word"
    push.0 swap
    exec.mem::pipe_preimage_to_memory
end
```

Use the returned end pointer to bound subsequent reads. Validate each field before using it, including any reserved zeros.

## Writing to the advice map

### Insert two words from the stack {#adv_insert}

`adv.insert_hdword` reads `[A, B]`, stores the eight elements in that order under their Poseidon2 merge and leaves the operands intact. `hmerge` then computes the same key on the operand stack.

```masm
push.8.7.6.5 push.4.3.2.1
# [A = [1, 2, 3, 4], B = [5, 6, 7, 8]]
adv.insert_hdword
hmerge
# [KEY]
```

### Insert a memory range under a chosen key {#adv_insert_mem}

`adv.insert_mem` reads `[KEY, start, end]` without consuming them. The `u32` addresses count field elements. The half-open range `[0, 8)` holds two words. Here the key is an arbitrary label.

```masm
push.4.3.2.1 mem_storew_le.0 dropw
push.8.7.6.5 mem_storew_le.4 dropw
push.8.0 push.12.11.10.9
# [KEY, 0, 8]
adv.insert_mem
dropw drop drop
```

Both instructions update the advice map for this execution. Reinserting identical data under the same key succeeds. Inserting different data under an existing key fails. Neither instruction writes to account storage.

## Requesting a Falcon signature

The standard transaction host can generate a new signature during account [authentication](../accounts/authentication.md) with a valid transaction summary and an authenticator. Outside authentication, a script can request an **existing** signature that the host supplied in advance.

This helper expects a message word followed by a public key commitment. The event places the encoded signature on the advice stack. `swapw` puts the public key commitment first for the Falcon-512 Poseidon2 verifier. Verification consumes both operands and the signature. An invalid signature aborts execution.

A valid signature shows that the holder of the corresponding key signed this message. For an approval, obtain the expected key commitment from trusted account or note storage. Bind the message to the action and a nonce that the account checks and advances to prevent replay.

```masm title="verify.masm"
use {AUTH_REQUEST_EVENT} from miden::protocol::auth
use miden::core::crypto::dsa::falcon512_poseidon2

proc verify_approval
    # [MESSAGE, PK_COMM]
    emit.AUTH_REQUEST_EVENT
    swapw
    # [PK_COMM, MESSAGE]
    exec.falcon512_poseidon2::verify
end
```

In a copy of the [MASM transaction lab](../masm/transaction-scripts.md#run-the-example), put `verify.masm` at the project root and run `cargo +1.98.1 test --locked --test approval` with the following test. `add_signature` encodes the signature under `Hasher::merge(&[pk_word, message])`, where `pk_word` is the public key commitment. The key order differs from the event's operand order.

```rust title="tests/approval.rs"
use miden_protocol::{Word, account::auth::AuthSecretKey};
use miden_standards::code_builder::CodeBuilder;
use miden_testing::{Auth, MockChain};

#[tokio::test]
async fn verify_supplied_signature() -> anyhow::Result<()> {
    let mut builder = MockChain::builder();
    let wallet = builder.add_existing_wallet(Auth::basic_falcon())?;
    let chain = builder.build()?;
    let secret = AuthSecretKey::new_falcon512_poseidon2();
    let pk = secret.public_key().to_commitment();
    let message = Word::from([1u32, 2, 3, 4]);
    let source = format!(
        r#"{}
@transaction_script
pub proc main
    push.{pk} swapw
    exec.verify_approval
end"#,
        include_str!("../verify.masm")
    );
    let script = CodeBuilder::default().compile_tx_script(source)?;
    chain
        .build_transaction(wallet.id())
        .tx_script(script)
        .tx_script_args(message)
        .add_signature(pk, message, secret.sign(message))
        .build()?
        .execute()
        .await?;
    Ok(())
}
```

The disposable key signs only the test message. The wallet separately authenticates the transaction. To exercise the failure path, replace `secret.sign(message)` with `secret.sign(Word::empty())` while keeping the lookup key unchanged. The event still finds an entry, but verification fails. The verifier can report `operation expected u32 values` during its final range check.

## Related

- [Authentication](../accounts/authentication.md) covers transaction authorization and nonce management.
- [Transaction Scripts](./transaction-scripts.md) combines a checked preimage with wallet calls.
- [The tx Module](./transaction-context.md) describes the transaction data available to MASM.
