---
sidebar_position: 3
title: "Common Pitfalls"
description: "Diagnose MASM stack, argument order, asset and transaction errors with small MockChain examples."
---

# Common Pitfalls

Read stack diagrams from left to right with the top first. A name like `amount` stands for one field element (`Felt`). A name like `ID` stands for a word of four elements.

<details>
<summary>Run the case.masm examples locally</summary>

Copy the [transaction lab](../../smart-contracts/masm/transaction-scripts) from `tests/masm/transaction-lab` in the docs repository. Keep its lockfile for VM 0.36.7 and protocol, standards and testing 0.19.0. In the copy, save this native Rust test as `tests/pitfall.rs`.

```rust title="tests/pitfall.rs"
use std::sync::Arc;
use miden_protocol::{Word, assembly::DefaultSourceManager};
use miden_standards::code_builder::CodeBuilder;
use miden_testing::{Auth, MockChain};

#[tokio::test]
async fn run_case() -> anyhow::Result<()> {
    let sources = Arc::new(DefaultSourceManager::default());
    let script = CodeBuilder::with_source_manager(sources.clone())
        .compile_tx_script(include_str!("../case.masm"))?;
    let mut builder = MockChain::builder();
    let wallet = builder.add_existing_wallet(Auth::IncrNonce)?;
    let chain = builder.build()?;
    chain.build_transaction(wallet.id())
        .tx_script(script)
        .tx_script_args(Word::from([1u32, 2, 3, 4]))
        .with_source_manager(sources)
        .build()?
        .execute()
        .await?;
    Ok(())
}
```

Save one complete `case.masm` block at the project root and run the test. Check the expected result beside each block. Most mistakes trigger an error, but the first wraparound example passes even with an overdraft. Run the same command after each repair.

```bash
cargo +1.98.1 test --locked --test pitfall -- --nocapture
```

The test wallet increments its nonce during authentication. The bank and counter examples use their own accounts and projects.

</details>

## Comparing Asset Amounts

### Problem

For a stack starting with `[ID, VALUE, ...]`, this check accepts any asset whose first value element is small enough. A non-fungible asset can pass it even though that element has no meaning as an amount.

```masm
dup.4 lte.1000000 assert.err="deposit limit exceeded"
```

### Solution

Import `miden::standards::assets::fungible_asset` and validate the two words before interpreting the amount. The procedure checks the asset's composition, class, padding and maximum amount. It leaves both words in place.

```masm
# [ID, VALUE, ...]
exec.fungible_asset::validate
# [ID, amount, 0, 0, 0, ...]
dup.4 lte.1000000 assert.err="deposit limit exceeded"
```

In the [bank's companion example](../miden-bank/08-complete-flows.md#step-4-compare-with-the-complete-example), `integration/tests/deposit_test.rs` uses a non-fungible asset with value `[25, 0, 7, 0]`. The comparison alone accepts 25. Validation fails with `fungible asset ID's composition must be fungible`.

On the Rust host, use `FungibleAsset::amount()` to get an `AssetAmount`. The account still needs to validate the words it receives from callers.

### Example from Bank Contract

In [Miden Bank](../miden-bank/02-constants-constraints.md), `credit` receives `[amount, current]` after the account validates the fungible asset. It enforces the per-deposit cap, rejects zero and bounds the sum before adding.

```masm title="contracts/bank-account/bank_account.masm"
const MAX_DEPOSIT = 1000000

proc credit()
    dup lte.MAX_DEPOSIT assert.err="deposit limit exceeded"
    dup neq.0 assert.err="empty deposit"
    dup push.FUNGIBLE_ASSET_MAX_AMOUNT swap sub
    dup.2 gte assert.err="balance limit exceeded"
    add
end
```

Import `FUNGIBLE_ASSET_MAX_AMOUNT` from `miden::protocol::asset`. The bank's limit uses base units.

For a deposit of 1,000,001, expect `deposit limit exceeded`. Even a deposit of one unit fails with `balance limit exceeded` when the ledger already holds the maximum. The check computes `maximum - amount` only after bounding the amount, then requires that remainder to cover the current balance.

---

## Direct Stack Access {#stack-limit-16-elements}

### Problem

The operand stack can grow beyond 16 elements. The processor limits its total depth separately. Instructions such as `dup` can directly address only indices 0 through 15. Here four padding words move 42 to index 16.

```masm title="case.masm"
@transaction_script
pub proc main
    dropw
    push.42 padw padw padw padw
    dup.16 eq.42 assert
    dropw dropw dropw dropw drop
end
```

The assembler rejects `dup.16` before execution with `invalid immediate: value must be in the range 0..16 (exclusive)`.

### Solution

Drop one unused padding word to bring 42 back to index 12. Replace the last two lines of the body with the following instructions.

```masm
dropw
dup.12 eq.42 assert
dropw dropw dropw drop
```

When you need all the values, save one before it leaves the window. In the [counter's increment note](../../get-started/your-first-smart-contract/create.md), `@locals(1)` reserves a slot for the expected count. The note can check the result after a call replaces the top 16 elements.

```masm
call.counter_contract::get_count
add.1 loc_store.0
call.counter_contract::increment_count
loc_load.0 assert_eq.err=ERR_INCREMENT
```

For a long list, process one item at a time. The bank's deposit note loads one asset per iteration and keeps the remaining count below the call frame.

---

## Passing Arguments Across a Call {#exported-procedure-argument-limit-4-words}

### Problem

The former Rust contract compiler checked exported procedure arguments against a four-word limit. In MASM, `pub proc` controls visibility. The instruction used to invoke the procedure determines which values it can see.

| Instruction | On entry | On return |
|---|---|---|
| `exec` | Shares the caller's stack and memory | Leaves its results on that same stack |
| `call` | Starts with the top 16 elements (four words) in a fresh memory context | Must return exactly 16 elements. The caller's deeper elements become accessible again. |

A seventeenth input stays with the caller. A pointer into the caller's memory would address a different memory space in the callee. The return depth matters too, even for a procedure that returns just one value.

```masm title="case.masm"
proc answer
    push.42
end

@transaction_script
pub proc main
    dropw
    call.answer
    eq.42 assert
end
```

The callee starts with 16 elements and pushes one more. Execution fails before the caller can check the answer.

```text
when returning from a call, stack depth must be 16, but was 17
```

### Solution

**Replace an unused input with the result.** Change `push.42` in `answer` to `push.42 swap drop`. This puts the unused first input above 42 and discards it. The caller receives 42 on top, with 15 elements below it. Order matters here. The VM pads the stack to a minimum of 16 elements, so dropping before pushing would still leave 17.

For a helper that should share the stack, the original `push.42` works with `exec.answer`. Keep using `call` for account procedures.

**Count elements at each boundary.** The bank's withdrawal takes two words for the asset, one for the serial number and two single elements for the tag and note type. That leaves two padding elements in the 16-element frame. Adding another word would require 18 elements.

**Read and check the request in the note.** The bank's withdrawal note reserves 16 local elements with `@locals(16)`. It reads the 14 committed items, checks their count and verifies the P2ID root itself. Only the payment inputs cross the call boundary.

```masm title="contracts/withdraw-request-note/withdraw_request_note.masm"
push.REQUEST_SIZE locaddr.0 exec.active_note::get_bounded_storage
eq.REQUEST_SIZE assert.err="expected 14 request items"
```

`REQUEST_SIZE` is 14. The [bounded read](../../smart-contracts/masm/note-scripts) rejects oversized storage. The equality check catches short requests before reading the locals. Consumption-time arguments arrive separately as one word.

**Look up persistent data by key.** The bank can retrieve a ledger entry from its own map instead of asking the caller to supply the current balance. After `balance_key` builds the [same key as the client](#storage-map-key-consistency), `dupw` keeps a copy for the write.

```masm title="contracts/bank-account/bank_account.masm"
proc load_entry()
    exec.balance_key
    dupw push.BALANCES[0..2] exec.active_account::get_map_item
end
```

---

## Word and Argument Order {#array-ordering-rustmasm-reversal}

### Problem

The test host passes `Word::from([1u32, 2, 3, 4])` through `.tx_script_args(...)`. The script starts with `[1, 2, 3, 4, ...]`. Four successive scalar pushes put the **last** scalar on top. This comparison fails with `wrong argument order`.

```masm title="case.masm"
@transaction_script
pub proc main
    push.1.2.3.4
    # [4, 3, 2, 1, 1, 2, 3, 4, ...]
    assert_eqw.err="wrong argument order"
end
```

### Solution

Replace `push.1.2.3.4` with `push.[1,2,3,4]`. A word literal puts element 0 on top. If pushing individual elements, use `push.4.3.2.1` for the same result. Both repairs compare all four elements and consume both words.

Follow the order specified by each interface. The counter uses the key `[0, 0, 0, 1]` in MASM and in the native client. Its [MockChain test](../../get-started/your-first-smart-contract/test.md) also reads `[1, 0, 0, 0]` and checks that this different key stays empty. The bank loads request positions 13 down to 10 to put position 10 on top for the [root check](#p2id-script-root).

---

## Felt Arithmetic Underflow/Overflow

### Problem

Subtracting 500 from a balance of 100 succeeds in the field. This test passes even though the withdrawal exceeds the balance.

```masm title="case.masm"
@transaction_script
pub proc main
    dropw
    push.100.500 sub
    push.18446744069414583921 assert_eq
end
```

### Why This Happens

Field addition and subtraction reduce the result modulo `p = 2^64 - 2^32 + 1`. Here `sub` computes `100 - 500`, so the result is `p - 400`. Adding one to `p - 1` gives zero. Neither operation signals an integer range error.

### Solution

Check the bounds before doing arithmetic. For `[withdrawal, balance, ...]`, the first `dup.1` copies the balance and the second copies the withdrawal. The comparison checks `balance >= withdrawal` and preserves the original inputs for `sub`.

```masm title="case.masm"
@transaction_script
pub proc main
    dropw
    push.100.500
    dup.1 dup.1 gte assert.err="insufficient balance"
    sub eq.500 assert
end
```

Expect `insufficient balance`. Replace `push.100.500` with `push.1000.500` and the result check passes. For equal amounts, use `push.500.500` and check for zero instead. For addition, use the remaining capacity check in [credit](#comparing-asset-amounts).

### Example from Bank Contract

The bank reads the current balance with the active note sender's key. After `load_entry` the amount is at depth 12. Duplicating the balance moves the amount one position deeper during the comparison.

```masm title="contracts/bank-account/bank_account.masm"
# [current, 0, 0, 0, KEY, ID, amount, 0, 0, 0, ...]
dup dup.13 gte assert.err="insufficient balance"
dup.12 sub exec.save_entry
```

:::danger Check before writing
A wrapped result can turn an overdraft into a large ledger credit. Check the withdrawal against the stored balance before subtraction and keep this check in the account even if the client also validates the amount.
:::

---

## Wallet Component Requirement

### Problem

Standard P2ID notes call the consuming account's `receive_asset` procedure. An account with only a counter and an authentication component lacks that procedure.

### Solution

Include `BasicWallet` when the account needs the standard wallet's receiving and sending procedures. The [counter test](../../get-started/your-first-smart-contract/test.md) builds this existing public account from the assembled counter component.

```rust
use miden_client::account::{
    AccountBuilder, AccountType, component::{BasicWallet, NoAuth},
};

let counter = AccountBuilder::new([3; 32])
    .account_type(AccountType::Public)
    .with_component(component)
    .with_component(BasicWallet)
    .with_component(NoAuth)
    .build_existing()?;
```

This fixture uses a deterministic seed and `NoAuth` for local tests. Configure authentication for your application, for example `AuthSingleSig`. If you restrict spending, review every exported send procedure before including a general-purpose wallet.

---

## Storage Map Key Consistency

### Problem

Storage map lookups return unexpected results or zeros when keys are constructed inconsistently.

### Solution

Use the same order in the bank and the client. A fungible asset's ID includes its metadata byte in limb 2. Replacing that limb with the raw faucet suffix changes the key.

```masm title="contracts/bank-account/bank_account.masm"
# [suffix, prefix, ID, VALUE] -> [KEY, ID, VALUE]
proc balance_key()
    dup.4 dup.6
    movup.2 movup.3
end
```

```rust title="integration/src/bank.rs"
pub fn balance_key(owner: AccountId, asset: FungibleAsset) -> Word {
    let id = asset.to_id_word();
    Word::from([owner.prefix().as_felt(), owner.suffix(), id[3], id[2]])
}
```

[Part 8](../miden-bank/08-complete-flows.md) checks both the getter and the committed map entry.

---

## Note Type Values

### Problem

Position 9 of the withdrawal request selects payment visibility. Treating every nonzero value as public would accept invalid inputs such as 2.

### Solution

Use the constants from `miden::protocol::note`. The native host passes the corresponding `NoteType` to `withdrawal_storage`.

| Value | MASM constant | Native type | Visibility |
|---|---|---|---|
| 1 | `NOTE_TYPE_PUBLIC` | `NoteType::Public` | Note details are public. |
| 0 | `NOTE_TYPE_PRIVATE` | `NoteType::Private` | The recipient needs the details off chain. |

In `withdraw`, the type starts at index 13 of `[ID, VALUE, SERIAL, tag, type, pad(2)]`. Move it to the top and check both possibilities. The original type remains available to create the payment.

```masm title="contracts/bank-account/bank_account.masm"
movup.13
dup eq.NOTE_TYPE_PUBLIC dup.1 eq.NOTE_TYPE_PRIVATE or
assert.err="invalid payment type"
```

In the bank's companion example, see `invalid_withdrawals` in `integration/tests/withdraw_test.rs`. The test builds valid public request data with `withdrawal_storage`, copies the raw storage values and overwrites item 9 with 2 before creating the note. It expects `invalid payment type`. For a valid payment, keep the 0 or 1 supplied by the host and use the matching visibility in the expected P2ID note.

---

## P2ID Script Root

### Problem

When creating P2ID (Pay-to-ID) output notes, you need the script's MAST root. A hardcoded digest can go stale when the standard script or the VM's hash function changes.

### Solution

In [Part 7](../miden-bank/07-output-notes.md), the host includes the standard root in positions 10–13 of the 14-element request. Compare the entire word with the linked P2ID entry point. The start position is unaligned, so load individual elements.

```masm title="contracts/withdraw-request-note/withdraw_request_note.masm"
loc_load.13 loc_load.12 loc_load.11 loc_load.10
procref.p2id::main assert_eqw.err="wrong P2ID script root"
```

In the account, `p2id::prepare_note` independently selects the standard script and uses the sender obtained via `active_note::get_sender`. A request cannot choose the payment script or substitute another recipient. The host can obtain the current root from the same locked standards release.

```rust
use miden_client::{note::P2idNote, Word};

let p2id_script_root = Word::from(P2idNote::script_root());
```

---

## Empty Transaction (No State Change, No Notes)

### Problem

The kernel rejects a transaction if its account patch is empty and it consumed no input notes. The check runs in the epilogue, after authentication. A successful script can still end with this error.

```text
executed transaction neither changed the account state, nor consumed any notes
```

Try this transaction script with the [Quick Start counter](../../get-started/your-first-smart-contract/test.md). Use its existing `NoAuth` account on MockChain with zero fees and no input notes. Save the script as `integration/increment.masm`.

```masm title="integration/increment.masm"
use counter_account::counter_contract

@transaction_script
pub proc main
    # [should_increment, 0, 0, 0, ...]
    if.true
        call.counter_contract::increment_count
        drop
    end
end
```

In a copy of `integration/tests/counter_test.rs`, link the script just after `CounterPackages::build()?`, before the test moves `packages.account` into the component.

```rust
use miden_standards::code_builder::CodeBuilder;

let script = CodeBuilder::default()
    .with_dynamically_linked_package(&packages.account)?
    .compile_tx_script(include_str!("../increment.masm"))?;
```

After building the chain, insert this check before consuming either increment note. Run the counter test. The zero flag skips the call, so execution fails at `.await?` with the kernel error above.

```rust
let executed = chain.build_transaction(id)
    .tx_script(script)
    .tx_script_args(Word::from([0u32, 0, 0, 0]))
    .build()?
    .execute()
    .await?;
let mut updated = chain.committed_account(id)?.clone();
updated.apply_patch(executed.account_patch())?;
assert_count(&updated, 1)?;
```

The standard `NoAuth` component increments the nonce only for a new account or a changed account. Here neither condition holds. The test wallet's `Auth::IncrNonce` would mask this error. A fee paid from the account's vault can also change the outcome.

### Solution

If the user requested an increment, pass `Word::from([1u32, 0, 0, 0])` and rerun the test. The call updates the map, returns the new count and lets `NoAuth` increment the nonce. The check applies the patch to a copy and verifies a count of one at `[0, 0, 0, 1]`. The committed count stays zero until `prove_next_block()` commits the transaction that consumes the first note. If the user requested no change, skip the transaction on the host.

If the flow naturally consumes a note, include it in the native client's request. Pass the `Note` with optional `NoteArgs`. The client uses the presence of an inclusion proof in its store to decide whether to consume it as an authenticated or unauthenticated note.

```rust
let request = TransactionRequestBuilder::new()
    .input_notes(vec![(input_note, None)])
    .build()?;
```

---

## Quick Reference Table

| Pitfall | Symptom | Solution |
|---|---|---|
| Unvalidated asset | Non-fungible data passes an amount check | Run `fungible_asset::validate` first |
| Stack index out of range | `dup.16` fails to assemble | Bring the item into indices 0–15 or save it in a local |
| Wrong call frame | A deeper input is hidden or the return depth is 17 | Fit inputs and outputs into 16 elements each |
| Word order | `assert_eqw` fails | Use a word literal or push the scalars last to first |
| Field wraparound | An overdraft produces a large credit | Check bounds before `add` or `sub` |
| Missing wallet procedure | A standard P2ID receipt fails | Provide `receive_asset` |
| Key mismatch | The getter returns zero after a deposit | Match the owner limbs and the encoded asset ID |
| Note type | `invalid payment type` | Use public (1) or private (0) |
| P2ID root | `wrong P2ID script root` | Use the linked standard root and check all four elements |
| Empty transaction | No account patch and no input notes | Check the intended state change or consume the intended note |

## Next Steps

- **[Debugging Guide](./debugging)** - Troubleshoot errors
- **[Testing Guide](./testing)** - MockChain patterns
- **[Miden Bank Tutorial](../miden-bank/)** - See these patterns in context
