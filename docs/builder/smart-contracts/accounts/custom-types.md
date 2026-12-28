---
title: "Custom Types"
sidebar_position: 3
description: "Define MASM structs and enums, specify their stack layouts and validate inputs to account procedures."
---

# Custom Types

A [component](./components.md) can give names to the fields of its inputs and results. The caller still passes field elements on the operand stack. Write down their order and validate them before using them.

Consider a spending policy with two limits and a switch that disables spending. Its caller needs to know which limit applies to one transaction and which applies to a whole day. The first three blocks form one module, `demo::policy`.

## Exporting structs

```masm
use miden::core::sys

pub type Limits = struct {
    per_tx: u32,
    per_day: u32,
}
```

`Limits` occupies two stack positions, `[per_tx, per_day]`, top first. `pub type` makes the type available to other modules. A private helper can use a local `type` instead. Neither declaration allocates [account storage](./storage.md).

A field can itself span several elements. For example, the standard `Asset` type contains an ID word followed by a value word. A struct containing a word and an asset would occupy twelve elements, leaving four unused positions in a 16-element account call.

## Exporting enums

```masm
pub enum Status : u8 {
    INACTIVE = 0,
    ACTIVE = 1,
}
```

A MASM enum stores only an integer tag (the discriminant). Both `0` and `1` fit in a single field element. So does `2`, which fits in a byte but has no meaning here. A procedure must reject it explicitly.

Pass any associated data in separate fields, as in `Policy` below. Specify which fields must be zero for each tag.

## Nested types

```masm
pub type Policy = struct {
    status: Status,
    limits: Limits,
    reserved: felt,
}

# [status, per_tx, per_day, reserved, pad(12)] -> [per_tx, per_day, pad(14)]
@account_procedure
pub proc effective_limits(policy: Policy) -> Limits
    dup eq.ACTIVE dup.1 eq.INACTIVE or
    assert.err="unknown policy status"
    movup.3 assertz.err="reserved field must be zero"
    # [status, per_tx, per_day, ...]

    movdn.2 u32assert2.err="limits must fit u32"
    # [per_tx, per_day, status, ...]
    dup.1 dup.1 u32gte assert.err="daily limit below transaction limit"

    movup.2 not
    if.true
        drop drop push.0.0
        exec.sys::truncate_stack
    end
end
```

The nested struct expands in place. The complete policy fits in one word. The procedure checks both limits even for an inactive policy. `dup.1 dup.1` copies the limits and `u32gte` checks that the daily limit is at least the per-transaction limit. Only after validating the tag can the procedure use it as a boolean.

This procedure interprets a caller's input. To enforce a real spending policy, read the account's own limits and check the amount inside the withdrawal procedure, as in [Patterns](../patterns.md).

The VM keeps at least 16 elements on the stack. On the inactive branch, dropping two fields leaves a padded frame. Pushing two zeros then raises its depth to 18. Without `exec.sys::truncate_stack`, the call fails as it returns, before the caller can read the zeros.

## Call the procedure

Link the component and run this [transaction script](../masm/transaction-scripts.md) on an account that exposes `effective_limits`. The kernel supplies the script argument word on top of the stack.

```masm
use demo::policy

@transaction_script
pub proc main
    call.policy::effective_limits
    push.25 assert_eq.err="wrong transaction limit"
    push.100 assert_eq.err="wrong daily limit"
end
```

With a signed test account, pass `Word::from([1u32, 25, 100, 0])` as the script arguments. The script checks both returned fields. Try the other inputs to see which check fails first.

| Input word, top first | Result |
| --- | --- |
| `[1, 25, 100, 0]` | Returns `[25, 100]`. Both assertions pass. |
| `[0, 25, 100, 0]` | Returns `[0, 0]`. The script's first assertion fails with `wrong transaction limit`. |
| `[2, 25, 100, 0]` | The component rejects the tag with `unknown policy status`. |
| `[1, 25, 100, 9]` | `reserved field must be zero` |
| `[1, 100, 25, 0]` | `daily limit below transaction limit` |
| `[1, 25, 4294967296, 0]` | `limits must fit u32` |

For the last row, construct the word with `Word::try_from([1u64, 25, 4_294_967_296, 0])?`. The daily limit fits in a field element. Using a Rust `u32` array would reject the literal before the script could test it.

## Types in submodules

A shared module can export types independently of procedures. Import the type by name, just as the wallet imports `Asset` from the protocol. For example, a second module in a package that exposes `demo::policy` can reuse the result layout.

```masm
use {Limits} from demo::policy

# [per_tx, per_day] -> [per_tx]
proc transaction_limit(limits: Limits) -> u32
    swap drop
end
```

## Rules summary

- Count the elements in nested fields, including every word of an asset. Keep the input and result of an account call within their respective 16-element frames.
- Validate discriminants, integer ranges and reserved positions. Unused call padding has no specified value. A reserved field is part of the input and can have a required value.
- Keep the order and meaning of fields stable across MASM, the host and stored words. Reordering two `u32` fields can change the meaning of an existing value without causing an assembly error.
