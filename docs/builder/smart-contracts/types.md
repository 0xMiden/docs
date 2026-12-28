---
title: "Types"
sidebar_position: 5.6
description: "Felt field arithmetic, Word layout, Asset encoding, and type conversions in the Miden Rust SDK."
---

# Types

Read a MASM stack diagram with the **top on the left**. Every position holds one field element. A procedure's interface tells you how to interpret those elements and how many it will consume. For example, `[ASSET_ID, ASSET_VALUE, pad(8)]` fills all 16 positions of an account call.

| Value | Elements | Stack order, top first |
| --- | ---: | --- |
| `felt`, including a checked `u32` | 1 | `[value]` |
| `AccountId` or `StorageSlotId` | 2 | `[suffix, prefix]` |
| `Word` | 4 | `[w0, w1, w2, w3]` |
| `Asset` | 8 | `[ASSET_ID, ASSET_VALUE]`, each a word |

The examples use MASM for the VM and native Rust for client conversions. For account procedures, the [host project](./masm/account-components.md) uses the Rust crates `miden-protocol`, `miden-standards` and `miden-testing` 0.19.0.

## Felt — Field elements {#felt--field-elements}

A `Felt` is an element of the Goldilocks prime field. Its canonical integer representation ranges from `0` to `p - 1`, where

$$
p = 2^{64} - 2^{32} + 1 = 18446744069414584321
$$

:::warning[Field arithmetic can wrap before a u64 overflows]
`add`, `sub` and `mul` reduce their results modulo $p$. Adding `1` to `p - 1` gives `0`, and subtracting `1` from `0` gives `p - 1`. Field division multiplies by an inverse. For balances and counters, check the permitted range **before** the operation, as in [Safe arithmetic](./patterns.md#safe-arithmetic).
:::

### Creating Felt values

`push.42` places the field element `42` on the stack. A sequence of scalar pushes puts the **last** number on top. For example, `push.10.3` produces `[3, 10]`.

On the host, `Felt::ZERO` and `Felt::ONE` give you the field constants. Every `u32` fits in the field. For a `u64` that came from user input, handle the error from `Felt::new`. This example checks both sides of the boundary.

```rust
use miden_protocol::Felt;

let answer = Felt::from(42u32);
assert_eq!(answer.as_canonical_u64(), 42);
let largest = Felt::MAX.as_canonical_u64();
assert_eq!(Felt::new(largest)?, Felt::MAX);

let sum = largest.checked_add(1).expect("p fits in u64");
assert_eq!(sum, 18_446_744_069_414_584_321u64);
assert!(Felt::new(sum).is_err());
```

Both `checked_add` and `saturating_add` use the `u64` limit, so both give $p$ here. `Felt::new` rejects the sum because the largest canonical field element is $p - 1$. Rust excerpts with `?` run in a host function that returns `anyhow::Result<()>`.

### Arithmetic

Given `[b, a]`, `sub` computes `a - b` and `div` computes `a` times the multiplicative inverse of `b`.

To run the standalone `begin … end` examples on VM 0.36.7, use a copy of the [first project](./masm/first-project.md). Each program checks its own results and leaves all 16 stack elements at zero on success.

1. Put one complete program at a time in `src/area.masm`.
2. In `src/main.rs`, replace the rectangle inputs with `let inputs = StackInputs::default();` and keep the call to `execute_sync`.
3. Replace the lines from `let area =` through `println!` with `assert!(output.stack.iter().all(|element| *element == Felt::from(0u32)));`.
4. Run `cargo run --locked` from the project directory.

```masm
begin
    push.10.3 add push.13 assert_eq
    push.10.3 sub push.7 assert_eq
    push.10.3 mul push.30 assert_eq
    push.5 add.1 mul.2 push.12 assert_eq
    push.0.1 sub push.18446744069414584320 assert_eq
    push.10.3 div push.12297829379609722884 assert_eq
end
```

The field quotient looks large, but multiplying it by `3` gives `10` modulo $p$. For whole units and a remainder, use unsigned integer division. This program checks that `10` divided by `3` leaves the remainder above the quotient.

```masm
begin
    push.10.3 u32assert2 u32divmod
    # => [remainder = 1, quotient = 3, ...]
    push.1 assert_eq
    push.3 assert_eq
end
```

Both forms of division fail for a zero divisor. Use `u32assert2` before integer operations on two untrusted elements. It rejects either operand outside `0` through `4294967295` and leaves both in place on success.

### Comparison and conversion

`eq` and `neq` compare elements. `lt`, `lte`, `gt` and `gte` compare their canonical integer values. Each comparison produces `1` for true or `0` for false. For example, `push.42 gt.100` produces `0`. A wrapped subtraction such as `0 - 1` compares **greater** than `100` because its result is `p - 1`.

`u32assert` checks a range without changing the value. To reject overflow as well, check the flag from the arithmetic instruction. Here the last assertion **deliberately fails**.

```masm
begin
    push.4294967295.1 u32assert2 u32overflowing_add
    # => [carry = 1, sum = 0, ...]
    assertz.err="sum exceeds u32"
    drop
end
```

Change `4294967295` to `4294967294` to get a zero carry and a sum of `4294967295`. The assertion consumes the carry and `drop` discards the sum. For larger amounts, see [Safe arithmetic](./patterns.md#safe-arithmetic).

### Advanced operations

`neg` computes the additive inverse, so `10` becomes `p - 10`. `is_odd` tests the parity of the canonical integer. `inv` computes a multiplicative inverse and fails on zero.

```masm
begin
    push.10 neg push.18446744069414584311 assert_eq
    push.7 is_odd assert
    push.7 dup inv mul push.1 assert_eq
    push.7 exp.3 push.343 assert_eq
    push.7 dup mul push.49 assert_eq
    push.7 pow2 push.128 assert_eq
end
```

Notice the last two results. To square `7`, use `dup mul` to get $7^2 = 49$. `pow2` uses `7` as the exponent and gives $2^7 = 128$.

## Word — Four field elements

A word groups four field elements. Hashes, [storage](./accounts/storage.md) values and map keys each fit in one word. A procedure can operate on a whole word with instructions such as `dupw`, `swapw` and `dropw`, or address its elements individually.

### Creating Words

`padw` pushes a zero word, `[0, 0, 0, 0]`. Pushing a word constant leaves **element zero** on top. To produce the same stack with scalar pushes, push the elements in reverse order.

```masm
const CONFIG = [10, 20, 30, 40]

begin
    push.CONFIG
    # => [10, 20, 30, 40, ...]
    push.40.30.20.10
    assert_eqw.err="word order changed"
end
```

Try `push.10.20.30.40` instead. It puts `40` on top and triggers `word order changed`. On the host, keep the same array order as the constant.

```rust
use miden_protocol::Word;

assert_eq!(Word::empty(), Word::from([0u32; 4]));
let config = Word::from([10u32, 20, 30, 40]);
assert_eq!(config[0].as_canonical_u64(), 10);
assert_eq!(config.into_elements()[3].as_canonical_u64(), 40);
```

### Indexing

Starting from `[10, 20, 30, 40, …]`, `dup.2` copies `30` to the top and leaves the original in place. If you use `movup.2` on the same initial stack, you get `[30, 10, 20, 40, …]`. Stack positions change after each instruction. The assembler resolves `CONFIG[0..2]` before execution, selecting the first two elements of the constant.

### Packing data into Words

Give each position a meaning and share that layout with the client. A configuration word might use `[limit, cooldown, 0, 0]`. This example packs `[cooldown, limit]` from the stack and checks the result against a word literal. Like `push.CONFIG`, `push.[100, 5, 0, 0]` puts element zero on top.

```masm
begin
    push.100.5
    # => [cooldown = 5, limit = 100, ...]
    push.0.0 movup.2 movup.3
    # => [100, 5, 0, 0, ...]
    push.[100, 5, 0, 0] assert_eqw
end
```

On the host, unpack the same word in array order. The last two positions are unused.

```rust
use miden_protocol::Word;

let config = Word::try_from([100u64, 5, 0, 0])?;
let [limit, cooldown, _, _] = config.into_elements();
assert_eq!(limit.as_canonical_u64(), 100);
assert_eq!(cooldown.as_canonical_u64(), 5);
```

The [counter](../get-started/your-first-smart-contract/create.md#storage-key-strategy) uses `[0, 0, 0, 1]` as its map **key** and `[count, 0, 0, 0]` as its **value**. Reversing the key reads a different entry. A missing entry reads as the zero word, which can hide the mistake until the count changes.

## Asset

An asset has two words. The **ID** identifies the asset in the vault. The **value** carries its amount or data commitment. After a call receives `[ASSET_ID, ASSET_VALUE, …]`, `dup.4` copies the first element of the value. A single `dropw` discards only the ID.

### Encoding

| Asset | ID word | Value word |
| --- | --- | --- |
| Fungible | `[0, 0, encoded_suffix, faucet_prefix]` | `[amount, 0, 0, 0]` |
| Standard non-fungible | `[h0, h1, encoded_suffix, faucet_prefix]` | `[h0, h1, h2, h3]` |

For a standard non-fungible asset, `h0` through `h3` form the hash of the asset data. The first two elements distinguish assets issued by the same faucet.

The faucet ID leaves its suffix's low byte clear. In the asset ID, bits 0–3 of that byte encode version 1, bits 4–5 encode the composition, and bits 6–7 must be zero. A fungible asset uses `0x11`. The faucet account ID separately determines whether assets trigger callbacks.

### Working with assets

This account procedure takes a valid faucet ID and a requested amount. It builds the two words, checks the ID in the vault and compares the balance with the requested amount. Constructing the words has no effect on the vault.

```masm
use miden::protocol::active_account
use {AccountId, AssetAmount} from miden::protocol::types
use miden::standards::assets::fungible_asset

# Inputs:  [faucet_suffix, faucet_prefix, amount, pad(13)]
# Outputs: [pad(16)]
@account_procedure
pub proc check_balance(faucet: AccountId, amount: AssetAmount)
    exec.fungible_asset::create
    # => [ASSET_ID, ASSET_VALUE, ...]
    dupw exec.active_account::has_asset
    assert.err="asset missing"
    exec.fungible_asset::get_active_account_balance
    # => [balance, amount, 0, 0, 0, ...]
    swap gte assert.err="insufficient balance"
    # => [0, 0, 0, pad(13)]
end
```

After `swap`, `gte` compares `balance >= amount`. The assertion consumes the result. The three zeros from `ASSET_VALUE` and the original 13 padding elements already fill the 16 return positions.

For an account holding 100 units, requesting 100 passes and requesting 101 fails with `insufficient balance`. The constructor checks the protocol amount limit, $2^{63} - 2^{31}$ in version 0.19.0. A `u32` limit would exclude some valid amounts.

Given an existing `asset: Asset` on the host, use the [`Asset`](https://github.com/0xMiden/protocol/blob/v0.19.0/crates/miden-protocol/src/asset/mod.rs) and [`AssetId`](https://github.com/0xMiden/protocol/blob/v0.19.0/crates/miden-protocol/src/asset/vault/asset_id.rs) accessors. `asset.id().faucet_id()` recovers the issuer without decoding the metadata byte by hand. `asset.value()` returns the typed value. Keep both words intact when passing an asset to the VM.

```rust
use miden_protocol::asset::Asset;

assert_eq!(asset.id().faucet_id(), asset.faucet_id());
let id = asset.to_id_word();
let value = asset.to_value_word();
assert_eq!(Asset::from_id_and_value_words(id, value)?, asset);
```

For example, [Miden Bank](../tutorials/miden-bank/) keys a balance by `[sender_prefix, sender_suffix, id[3], id[2]]`. The bank puts the sender's prefix first in this map key even though it receives the suffix first on the stack. Substituting the raw faucet suffix for `id[2]` loses the metadata byte and changes the key.

## AccountId

`active_account::get_id` returns `[suffix, prefix]`. Compare both elements. This account procedure expects the same order from its caller.

```masm
use miden::protocol::active_account
use miden::protocol::account_id
use {AccountId} from miden::protocol::types

# Inputs:  [expected_suffix, expected_prefix, pad(14)]
# Outputs: [pad(16)]
@account_procedure
pub proc check_id(expected: AccountId)
    exec.active_account::get_id
    exec.account_id::eq
    assert.err="unexpected account"
end
```

The Rust host can pass `[id.suffix(), id.prefix().as_felt()]` in that order. The check compares a supplied ID with the active account. For access control, obtain the expected identity from a trusted source, as in [Patterns](./patterns.md#access-control).

## Other types

A `StorageSlotId` also takes two elements. With `const VALUE_SLOT = word("demo::settings::value")`, `push.VALUE_SLOT[0..2]` puts the slot's suffix above its prefix. A map read takes `[slot_suffix, slot_prefix, KEY]` and returns a word.

A note index identifies a note within a transaction. [`NoteType`](https://docs.rs/miden-protocol/0.19.0/miden_protocol/note/enum.NoteType.html) controls whether the network publishes the note details (`Public`) or a commitment to those details (`Private`). Metadata and attachments remain public in both cases.

A tag helps clients discover a note, while the note script enforces the spending conditions. A recipient commitment and a script root each occupy a word. See [Reading Notes](./notes/reading-notes.md) for the corresponding interfaces.

## Type conversion table

These are native Rust conversions for the client and test harness.

| From | To | Host expression |
| --- | --- | --- |
| `u32` | `Felt` | `Felt::from(n)` |
| `u64` | `Felt` | `Felt::new(n)?` |
| `Felt` | `u64` | `f.as_canonical_u64()` |
| `[Felt; 4]` | `Word` | `Word::new(elements)` or `Word::from(elements)` |
| `[u32; 4]`, `[u16; 4]`, `[u8; 4]` or `[bool; 4]` | `Word` | `Word::from(elements)` |
| `[u64; 4]` | `Word` | `Word::try_from(elements)?` |
| `Word` | `[Felt; 4]` | `word.into_elements()` or `let elements: [Felt; 4] = word.into()` |
| `Asset` | Two words | `(asset.to_id_word(), asset.to_value_word())` |
| ID and value words | `Asset` | `Asset::from_id_and_value_words(id, value)?` |

Use these layouts when defining [component interfaces](./accounts/components.md) and [custom types](./accounts/custom-types.md). For the host API, see [`Felt`](https://docs.rs/miden-protocol/0.19.0/miden_protocol/struct.Felt.html), [`Word`](https://docs.rs/miden-protocol/0.19.0/miden_protocol/struct.Word.html) and [`Asset`](https://docs.rs/miden-protocol/0.19.0/miden_protocol/asset/struct.Asset.html) in `miden-protocol` 0.19.0.
