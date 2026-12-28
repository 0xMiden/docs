---
title: "Patterns"
sidebar_position: 6
description: "Common patterns and security considerations for Miden smart contracts."
---

# Patterns

Put each check where the account enforces it. A note can supply the requested operation, but a different note or transaction script might call the same procedure with different arguments. The examples below check who can act, how often they can act and how much they can spend.

## Access control

:::warning[No direct equivalent of Solidity's msg.sender]
In Solidity, [`msg.sender`](https://docs.soliditylang.org/en/latest/units-and-global-variables.html#block-and-transaction-properties) identifies the immediate caller. In Miden, `call` passes stack arguments to the account procedure without authenticating the caller's identity. Verify any account ID supplied as an argument.

- **Who created the note?** While an input note is active, both its script and the account procedures it calls can read the sender with `active_note::get_sender`. The lookup fails without an active note. By the time the transaction script runs, all input note scripts have finished.
- **Who authorizes the transaction?** The kernel invokes the native account's [authentication procedure](./accounts/authentication.md) during the epilogue. For example, `AuthSingleSig` verifies a Falcon-512 or ECDSA signature over the transaction summary. An invalid signature aborts the transaction.
:::

Suppose Alice sends a deposit note to [Miden Bank](../tutorials/miden-bank/). Alice's account is the note sender. The bank is the native account that consumes the note. Before crediting Alice, `bank_account::deposit` checks both elements of the depositor ID supplied by the script against the note sender. The procedure imports `miden::protocol::active_note`.

```masm
# => [depositor_suffix, depositor_prefix, ASSET_ID, ASSET_VALUE, ...]
exec.active_note::get_sender
# => [sender_suffix, sender_prefix, depositor_suffix, depositor_prefix, ...]
movup.2 assert_eq.err="wrong depositor" assert_eq.err="wrong depositor"
# => [ASSET_ID, ASSET_VALUE, ...]
```

`movup.2` brings the claimed suffix next to the sender suffix. The first assertion consumes that pair and the second compares the prefixes. A forged claim fails before the bank credits a balance. This check binds a deposit to its sender. It still allows different senders to deposit.

For a single authorized sender, the `miden::standards::access::ownable2step` module provides `get_owner`, `get_nominated_owner`, `is_sender_owner` and `assert_sender_is_owner`. Its transfer protocol uses `transfer_ownership` followed by `accept_ownership`. An owner can also call `renounce_ownership` if the account exposes that operation.

:::warning Choose the owner carefully
The sender identifies the account that created the note. It says nothing about which script that account ran. Use an owner account that authenticates its actions. Anyone able to issue arbitrary notes from the owner can pass a sender check.
:::

## Rate limiting {#rate-limiting}

Suppose an owner sends a periodic check-in note. Record **at most one check-in per reference block**. `tx::get_reference_block_number` returns the number of the block the executor used for the transaction. The transaction can land in a later block.

Create two named `Value` slots when building the component. Use the owner's actual ID in the first one.

| Slot name | Initial word |
| --- | --- |
| `miden::standards::access::ownable2step::owner_config` | `[owner_suffix, owner_prefix, 0, 0]` |
| `demo::check_in::last` | `[0, 0, 0, 0]` |

The last two positions in the owner slot are reserved for a nominated owner. The check-in slot stores `[last_block, initialized, 0, 0]`. A separate flag makes a first check-in at block zero distinguishable from an unused slot.

```masm
use miden::protocol::active_account
use miden::protocol::native_account
use miden::protocol::tx
use miden::standards::access::ownable2step

const LAST = word("demo::check_in::last")

# Inputs:  [pad(16)]
# Outputs: [pad(16)]
@account_procedure
pub proc check_in()
    exec.ownable2step::assert_sender_is_owner

    push.LAST[0..2] exec.active_account::get_item
    # => [last_block, initialized, 0, 0, ...]
    swap
    if.true
        exec.tx::get_reference_block_number
        # => [current, last_block, 0, 0, ...]
        u32assert2 u32lt assert.err="reference block must advance"
    else
        drop
    end
    drop drop

    push.0.0.1 exec.tx::get_reference_block_number
    # => [current, 1, 0, 0, ...]
    push.LAST[0..2] exec.native_account::set_item dropw
end
```

Call `check_in` from a note on this account. The owner check runs first. On the first call, the `else` branch discards the unused block number. On later calls, `u32lt` requires `last_block < current`. A caller cannot alternate between older and newer reference blocks to reset the limit. The final `dropw` discards the old slot value.

| Attempt | Result |
| --- | --- |
| First owner check-in at reference block 0 | Stores `[0, 1, 0, 0]` |
| Second call in the same transaction | Fails with `reference block must advance` and rolls back both calls |
| Owner check-in with reference block 1 after committing the first check-in | Stores `[1, 1, 0, 0]` |
| Note from a different sender | Fails with `note sender is not the owner` |

This limits the sequence of reference blocks. Several transactions using different references may still land in one inclusion block. For a longer cooldown, compare the [elapsed block count](#safe-arithmetic) with the required delay. See [Transaction Context](./transactions/transaction-context.md) for other block data.

## Spending policy {#spending-policy}

A spending policy belongs in the account code that removes assets. This runnable
MASM example uses shipped `miden-protocol`, `miden-standards`, `miden-testing`, and
`miden-tx` **0.19.0**, with VM **0.36.7** and Rust **1.98.1**. It enforces a fixed
**lifetime allowance for one fungible asset**, measured in that asset's smallest
units. It is developer account authorization and storage behavior; consumer wallet
limits and the Partner Mainnet bridge cap are separate controls.

The component stores the configured asset ID and remaining allowance in named
`Value` slots. Its `send` procedure accepts only an amount and output-note index:
the caller cannot substitute a different asset ID. Each successful send subtracts
from the stored allowance before moving assets from the vault to the note. A
second send reads the updated storage, so splitting a spend across calls or
transactions does not evade the budget.

### Account component

Save this complete component as `masm/policy.masm` in the example package:

```masm
use miden::protocol::active_account
use miden::protocol::native_account
use miden::protocol::output_note

# CONSTANTS
# =================================================================================================

const ASSET_SLOT = word("demo::spending_policy::asset")
const REMAINING_SLOT = word("demo::spending_policy::remaining")

# ERRORS
# =================================================================================================

const ERR_AMOUNT_NOT_U32 = "spending amount must fit u32"
const ERR_AMOUNT_ZERO = "spending amount must be positive"
const ERR_ALLOWANCE_NOT_U32 = "spending allowance must fit u32"
const ERR_ALLOWANCE_EXCEEDED = "spending allowance exceeded"

# PUBLIC INTERFACE
# =================================================================================================

pub use {create_note} from miden::standards::note::note_creator
pub use {receive_asset} from miden::standards::wallets::basic

#! Moves a positive u32 amount of the configured fungible asset to an output note.
#! Debits the persistent lifetime allowance; receiving assets does not reset it.
#!
#! Inputs:  [amount, note_idx, pad(14)]
#! Outputs: [pad(16)]
#!
#! Where:
#! - amount is the quantity in the asset's smallest units.
#! - note_idx is the index of an output note already created in this transaction.
#!
#! Panics if:
#! - amount is zero, exceeds u32, or exceeds the remaining allowance.
#! - the stored allowance is not a u32.
#! - native_account::remove_asset or output_note::add_asset fails.
#!
#! Invocation: call
@account_procedure
@locals(2)
pub proc send
    loc_store.0 loc_store.1

    loc_load.0 u32assert.err=ERR_AMOUNT_NOT_U32
    dup neq.0 assert.err=ERR_AMOUNT_ZERO drop

    push.REMAINING_SLOT[0..2] exec.active_account::get_item
    movdn.4 dropw
    # => [remaining, pad(16)]

    u32assert.err=ERR_ALLOWANCE_NOT_U32
    dup loc_load.0 u32gte assert.err=ERR_ALLOWANCE_EXCEEDED
    loc_load.0 sub
    # => [new_remaining, pad(16)]

    push.0.0.0 movup.3
    push.REMAINING_SLOT[0..2] exec.native_account::set_item dropw
    # => [pad(16)]

    # construct only the configured asset; the caller supplies no asset ID
    loc_load.1
    push.0.0.0 loc_load.0
    push.ASSET_SLOT[0..2] exec.active_account::get_item
    # => [ASSET_ID, ASSET_VALUE, note_idx, pad(16)]

    dupw.1 dupw.1
    exec.native_account::remove_asset dropw
    exec.output_note::add_asset
end
```

Both operands are asserted to be `u32`, and the amount is checked against the
allowance **before** subtraction. Under those bounds, `sub` produces an ordinary
nonnegative integer result without field wraparound. The asset quantity itself is
constructed as `[amount, 0, 0, 0]`; the supported outgoing amount is deliberately
limited to `u32::MAX`, even though the protocol supports larger fungible amounts.

`create_note` and `receive_asset` are re-exported individually. Receiving funds
adds to the vault without replenishing the allowance. Do **not** compose this
account with the full `BasicWallet`: it would also export an unrestricted
`move_asset_to_note`. Likewise, another component that removes assets or writes
the policy slots could bypass the policy. Account composition is part of the
policy's security boundary.

### Construct and execute locally

The complete local validation fixture is `tests/patterns/spending-policy/` in the
[Miden docs repository](https://github.com/0xMiden/docs). Its `tests/policy.rs`
compiles the component with `CodeBuilder`, initializes these slots, and composes
it with Falcon singlesig authentication. This is the account-construction
excerpt executed by the tests:

```rust
    let asset = FungibleAsset::mock(balance).unwrap_fungible();
    let code = CodeBuilder::default()
        .compile_component_code("demo::spending_policy", include_str!("../masm/policy.masm"))?;
    let component = AccountComponent::new(
        code.clone(),
        vec![
            StorageSlot::with_value(
                StorageSlotName::new("demo::spending_policy::asset")?,
                asset.to_id_word(),
            ),
            StorageSlot::with_value(
                StorageSlotName::new(REMAINING_SLOT)?,
                Word::from([allowance, 0, 0, 0]),
            ),
        ],
        AccountComponentMetadata::new("SpendingPolicy"),
    )?;
    let mut builder = MockChain::builder().verification_base_fee(0);
    let account = builder.add_account_from_builder(
        Auth::basic_falcon(),
        AccountBuilder::new([42; 32])
            .account_type(AccountType::Public)
            .with_component(component)
            .with_assets([asset.into()]),
        AccountState::Exists,
    )?;
```

`build_existing` funding and `FungibleAsset::mock` are test fixtures. The sender's
`Auth::basic_falcon()` uses the shipped singlesig verification procedure; its
keys and signatures are generated locally for the tests. `Auth::IncrNonce` is used
only by the recipient fixture. No RPC connection, faucet request, or real
transaction is involved. The fixture explicitly sets and checks a zero
verification fee. On a nonzero-fee chain, the shipped singlesig component also
pays transaction fees from the vault through `fee::pay_fee`; that removal does
not debit this counter. The P2ID fixtures also avoid fee sponsorship, which
can require payment even when the verification fee is zero. This example limits
explicit `send` calls, not every possible vault outflow or fee payment.

The harness constructs a P2ID recipient and calls `create_note`, then calls
`send` with the returned note index and the requested amount. After execution it
checks the output-note asset, reduced vault balance, reduced allowance, and nonce.
`add_pending_executed_transaction` followed by `prove_next_block` commits the
result in MockChain; subsequent transactions read that committed allowance.

From the docs repository root, run:

```bash
cargo +1.98.1 test --locked --manifest-path tests/patterns/spending-policy/Cargo.toml
```

The 11 tests exercise these cases:

| Case | Expected behavior |
| --- | --- |
| Spend 1 or 40 of a 100-unit allowance | Asset moves to the output note; allowance decreases |
| Spend exactly 100 | Succeeds; allowance becomes zero |
| Spend 101 | Fails with `spending allowance exceeded` |
| Spend 60 then 41 in one transaction | Entire transaction fails |
| Commit 60, then commit 40, then try 1 | First two succeed; third fails |
| Zero amount or exhausted allowance | Fails before asset removal |
| Spend `u32::MAX`; try `u32::MAX + 1` | Boundary succeeds; larger amount fails the u32 assertion |
| Receive funds after exhausting allowance | Vault grows; allowance stays zero and sends still fail |
| Missing authenticator or wrong Falcon key | Transaction fails authentication |
| Call unrestricted BasicWallet send or remove assets from the transaction script | Procedure authorization rejects the bypass |

Rejected transactions leave the committed account unchanged. The tests match the
policy's exact error codes, the VM's u32 assertion, and Falcon's failed assertion;
they also verify that neither bypass procedure is authorized by the account.

### Scope

This example has no allowance reset, rolling window, recipient allowlist, or
administrative storage setter. Repeated receipts do not extend its lifetime
budget. The code demonstrates a supported account-component pattern and local
execution, not a production custody system. Adding resets, extra assets,
fee-paying behavior, upgrades, or additional account components requires a new
policy design and tests for every asset-removal path.

## Security

### Assertions and error handling

Use `assert` for a condition that must be `1`, `assertz` for a value that must be zero and `assert_eq` for two values that must match. These three instructions consume their operands. Duplicate a value first if you still need it.

In this example, `u32assert` checks the range and leaves the amount on the stack. `dup` then saves a copy so the amount survives the nonzero check.

```masm
# Input: [amount, ...]
u32assert.err="amount must fit u32"
dup neq.0 assert.err="amount must be positive"
# Output: [amount, ...]
```

An amount of `0` fails the second check. An amount of `4294967296` fails the first. Either failure stops the entire transaction, including any earlier writes. If a failed check should allow another path, return a Boolean and branch on it with `if.true`. An ignored flag has no effect.

### Replay protection

A state-changing transaction must advance the account nonce. Standard single-signature authentication increments it and includes the final nonce in the signed transaction summary. A custom authentication procedure must call `native_account::incr_nonce` once when account state changes. If you verify a signature, make sure it covers the final nonce. For a consumed note, the network separately records its nullifier to prevent another spend.

### Safe arithmetic

To require a cooldown of five reference blocks, check the subtraction before comparing the elapsed time. The snippet expects the previous block on top. In `check_in`, the `if.true` branch has `[current, last_block, …]` after the block lookup. Replace its `u32assert2 u32lt assert.err=…` line with `swap` followed by the instructions below. Leave the first-use branch unchanged.

```masm
# Input: [last_block, current, ...]
u32assert2
u32overflowing_sub
# => [borrow, elapsed, ...]
assertz.err="reference block went backwards"
u32gte.5 assert.err="cooldown has not elapsed"
```

With `last_block = 10`, a current block of `15` passes and `14` fails the cooldown. A current block of `9` fails the borrow check. Ignoring the borrow would leave `4294967295`, which passes a five-block threshold. Plain field `sub` would give `p - 1` instead. If the desired result for a backwards reference is zero, replace the borrow assertion with `if.true drop push.0 end` to clamp the elapsed count before checking it.

For amounts beyond `u32`, compare the requested amount with the available balance **before** subtracting. For addition, bound the deposit first, then check `current <= maximum - amount`. Miden Bank uses this helper for a deposit into an existing balance.

```masm
use {FUNGIBLE_ASSET_MAX_AMOUNT} from miden::protocol::asset

const MAX_DEPOSIT = 1000000

# [amount, current] -> [updated]. Check before adding so the field cannot wrap.
proc credit()
    dup lte.MAX_DEPOSIT assert.err="deposit limit exceeded"
    dup neq.0 assert.err="empty deposit"
    dup push.FUNGIBLE_ASSET_MAX_AMOUNT swap sub
    # [maximum - amount, amount, current]
    dup.2 gte assert.err="balance limit exceeded"
    add
end
```

The per-deposit cap of 1,000,000 is below the protocol maximum, so the subtraction is safe. `dup.2` copies the current balance above the remaining headroom. `gte` checks that the headroom is at least that balance. A deposit of `1` at `maximum - 1` succeeds. The same deposit at `maximum` fails with `balance limit exceeded` before `add` can run. See [field arithmetic](./types.md#felt--field-elements) for the wraparound behavior.

### Anti-patterns

- **Storing secrets in code.** Public account code and public note scripts are visible to observers.
- **Protecting only a script.** Check every exported procedure that can perform the operation or rewrite the policy slots.
- **Using field division for whole units.** For checked 32-bit operands, `u32divmod` returns the remainder above the quotient. Decide explicitly who keeps the remainder.

## Testing rejection paths {#no_std-environment}

Run a valid case and a deliberately invalid case against the same initial state in [MockChain](./masm/testing-mockchain.md). Check the specific assertion message or its `MasmError` code. For a failed check-in, verify that the committed slot and nonce are unchanged and the note is still unspent. A missing procedure or authenticator can also stop execution, so checking only that an error occurred can hide a broken guard.

For example, call the [depositor check](#access-control) from a transaction script with the correct ID. The lookup fails before either `assert_eq`. With no input notes, protocol 0.19.0 reports `requested input note index should be less than the total number of input notes`. If a note script has already run, the error is `failed to access note metadata of active note because no note is currently being processed`.

When a test fails, start by checking where the value should live.

| What to inspect | Where to look |
| --- | --- |
| Arguments just before a check | Import `miden::core::debug` and insert `exec.debug::print_stack` before the assertion. The MockChain host prints the stack. |
| A value needed after a `call` | Save it in a procedure local before the call replaces the top 16 elements, as in the [counter note](./cross-component-calls.md#example-counter-note-calling-counter-contract). |
| A value needed in the next transaction | Write it to a `Value` slot or a `StorageMap` and inspect the committed [account storage](./accounts/storage.md). |

For source locations and readable assertion messages, keep the package's debug information and share the source manager with the executor. See [Debugging MASM](./masm/debugging.md).
