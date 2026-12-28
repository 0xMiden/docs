---
title: "Storage"
sidebar_position: 2
description: "Read and write named value and map slots in MASM, including packed words, map keys and initial values."
---

# Storage

A counter needs one number. A bank needs a balance for each depositor and asset. Both can use a **map slot**, but they choose different keys. For a setting that applies to the whole account, such as the bank's initialization flag, use a **value slot**.

## Storage slots

An account has up to **255 slots** across all components. Each slot has a name, a kind and a value or map. The host can supply these slots directly to `AccountComponent::new` or build them from a [package schema](./components.md#initialize-the-component). For example, the following Rust creates empty slots with the [Miden Bank](../../tutorials/miden-bank/index.md) layout.

```rust
use miden_protocol::account::{StorageSlot, StorageSlotName};

let slots = vec![
    StorageSlot::with_empty_value(StorageSlotName::new("bank_account::bank::initialized")?),
    StorageSlot::with_empty_map(StorageSlotName::new("bank_account::bank::balances")?),
];
```

The following MASM excerpts use the same names. Start the component with these imports and constants.

```masm
use miden::core::sys
use miden::protocol::active_account
use miden::protocol::native_account
use {AccountId, Asset} from miden::protocol::types

const FLAG = word("bank_account::bank::initialized")
const BALANCES = word("bank_account::bank::balances")
```

`word("…")` hashes the name. `push.FLAG[0..2]` places its first two elements on the stack as `[slot_id_suffix, slot_id_prefix]`, top first. Reordering the Rust vector leaves the IDs unchanged. Renaming a slot changes its ID and breaks readers of the old layout. The slot name and the key **within** a map are separate inputs.

## Value slots

### Reading

The bank reads a whole word and checks the flag in element zero. This private helper consumes the flag with `assert` and drops the remaining three elements.

```masm
proc require_initialized()
    push.FLAG[0..2] exec.active_account::get_item
    # [initialized, 0, 0, 0, ...]
    assert.err="bank not initialized" drop drop drop
end
```

### Writing

```masm
# [pad(16)] -> [pad(16)]
@account_procedure
pub proc initialize()
    push.FLAG[0..2] exec.active_account::get_item
    assertz.err="bank already initialized" drop drop drop

    push.0.0.0.1 push.FLAG[0..2]
    # [slot_id_suffix, slot_id_prefix, 1, 0, 0, 0, ...]
    exec.native_account::set_item dropw
end
```

The first call changes the zero word to `[1, 0, 0, 0]`. The separate scalar pushes put the last scalar on top. `set_item` returns the **old word**, which `dropw` discards. A second call reads the new flag and fails with `bank already initialized`, even within the same transaction.

The flag prevents repeated initialization. The account's authentication policy determines who can authorize the first call. The bank's deposit and withdrawal procedures call `exec.require_initialized` before moving funds.

### Packing multiple values

A value slot can hold four related fields. For example, give a separate limits component a value slot named `demo::limits::config`. These helpers store two unsigned 32-bit limits and return either the previous word or the current per-transaction limit.

```masm
use miden::protocol::active_account
use miden::protocol::native_account

const CONFIG = word("demo::limits::config")

# [per_tx, per_day] -> [OLD_CONFIG]
proc set_limits(per_tx: u32, per_day: u32) -> word
    u32assert2
    push.0.0 movup.3 movup.3
    # [per_tx, per_day, 0, 0]
    push.CONFIG[0..2] exec.native_account::set_item
end

# [] -> [per_tx]
proc get_max_per_tx() -> u32
    push.CONFIG[0..2] exec.active_account::get_item
    movdn.3 drop drop drop
end
```

With `[25, 100]` on entry, the stored word is `[25, 100, 0, 0]`. The getter keeps `25`. The setter checks that both numbers fit in 32 bits. To require `per_day >= per_tx`, add the comparison in [Custom Types](./custom-types.md#nested-types) before writing. Authorize changes to the limits and enforce them when spending.

## Map slots

Maps associate a four-element key with a four-element value. An absent key reads as the zero word. Writing the zero word clears the entry. If your application must distinguish “present with zero” from “absent”, reserve a presence flag in the value.

### Reading from a map

Continue the bank module with this key builder and getter. A depositor arrives as `[suffix, prefix]`. An asset occupies two words, its ID followed by its value. The bank deliberately puts the depositor **prefix first** in the map key.

```masm
# [suffix, prefix, ID, VALUE, ...] -> [KEY, ID, VALUE, ...]
proc balance_key()
    dup.4 dup.6
    # [id3, id2, suffix, prefix, ID, VALUE, ...]
    movup.2 movup.3
    # [prefix, suffix, id3, id2, ID, VALUE, ...]
end

# [suffix, prefix, ID, VALUE, pad(6)] -> [amount, pad(15)]
@account_procedure
pub proc get_depositor_balance(depositor: AccountId, asset: Asset) -> felt
    exec.balance_key
    push.BALANCES[0..2] exec.active_account::get_map_item
    # [amount, 0, 0, 0, ID, VALUE, pad(6)]
    movdn.11 dropw dropw drop drop drop
    exec.sys::truncate_stack
end
```

The getter moves the amount below the eleven elements it discards, leaving `[amount, pad(15)]` for the caller. In Rust, use `asset.to_id_word()` for a `FungibleAsset` and copy elements 3 and 2 in that order. Element 2 includes asset metadata. Replacing it with the raw faucet suffix would select a different entry.

### Writing to a map

When updating a balance, keep a copy of the key. These two bank helpers load and save **full words**. The calling procedure checks the sender and asset and changes the amount between the two calls.

```masm
# [suffix, prefix, ID, VALUE, ...] -> [BALANCE, KEY, ID, VALUE, ...]
proc load_entry()
    exec.balance_key
    dupw push.BALANCES[0..2] exec.active_account::get_map_item
end

# [BALANCE, KEY, ID, VALUE, ...] -> [ID, VALUE, ...]
proc save_entry()
    swapw push.BALANCES[0..2]
    # [slot_id_suffix, slot_id_prefix, KEY, BALANCE, ID, VALUE, ...]
    exec.native_account::set_map_item dropw
end
```

`dupw` saves the key for the write. `swapw` puts it above the new balance. The setter returns the previous balance word, so dropping it exposes the asset for the vault operation. The bank credits only the active note's sender. Exposing a public setter that accepts an arbitrary depositor and balance would bypass that check.

## Storage layout conventions

Document each name, kind and word layout together. A word constant such as `[0, 0, 0, 1]` pushes element zero on top. This differs from a sequence of scalar pushes such as `push.0.0.0.1`.

| Slot | Kind | Key | Value |
| --- | --- | --- | --- |
| `bank_account::bank::initialized` | Value | — | `[flag, 0, 0, 0]` |
| `bank_account::bank::balances` | Map | `[prefix, suffix, id3, id2]` | `[amount, 0, 0, 0]` |
| `counter_account::counter_contract::count_map` | Map | `[0, 0, 0, 1]` | `[count, 0, 0, 0]` |

## Low-level storage access

Use `active_account` for current reads and `native_account` for writes and transaction-start snapshots. Map operations require a map slot. Passing `FLAG` to `get_map_item` fails even if the requested key is zero.

For example, this additional helper in the bank module takes a key and returns the initial flag and balance words. The map read consumes the slot ID and the key. The value read then places the flag above the balance.

```masm
# [KEY] -> [INITIAL_FLAG, INITIAL_BALANCE]
proc initial_values(key: word) -> (word, word)
    push.BALANCES[0..2] exec.native_account::get_initial_map_item
    push.FLAG[0..2] exec.native_account::get_initial_item
end
```

Suppose a balance starts at `10` and two writes set it to `15` and then `9`. The setters return `10` and `15`. After both writes, `get_map_item` reads `9` while `get_initial_map_item` still reads `10`. The same distinction applies to value slots.

See [Types](../types.md) for word representation, [Custom Types](./custom-types.md) for field layouts and [Patterns](../patterns.md) for a spending policy that checks storage before moving assets.
