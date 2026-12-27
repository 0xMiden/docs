---
title: "The tx Module"
sidebar_position: 2
description: "Block queries, note commitments, and expiration management with the tx module."
---

# The tx Module

Use `miden::protocol::tx` to inspect the block a transaction references, read note counts and commitments, or limit how long the transaction remains valid. These procedures run inside the [transaction kernel's execution environment](./introduction.md#the-transaction-context).

## The `tx` module

Import the module at the top of your MASM file.

```masm
use miden::protocol::tx
```

The following fragments run inside a procedure. `exec` invokes a procedure in the current context. Stack diagrams put the top element on the left and omit unchanged elements. An uppercase name denotes a word of four field elements.

### Block information

```masm
exec.tx::get_reference_block_number
# [block_num]
exec.tx::get_reference_block_commitment
# [BLOCK_COMMITMENT, block_num]
exec.tx::get_block_timestamp
# [timestamp, BLOCK_COMMITMENT, block_num]
drop dropw drop
```

The number and Unix timestamp in seconds each fit in one `u32`. The commitment identifies the reference block header. The last line discards all three results. To query a particular block, `exec.tx::get_block_commitment` replaces a block number on the stack with its commitment. The number must fit in a `u32` and cannot exceed the reference block number. For an older block the host must also provide the authentication witness.

The executor can choose an older reference block. A timestamp can therefore lag the chain tip, and block timestamps are approximate. Set an expiration delta when the age of the reference matters, for example when reading a price from a foreign account.

### Note commitments

```masm
exec.tx::get_input_notes_commitment
exec.tx::get_output_notes_commitment
# [OUTPUT_COMMITMENT, INPUT_COMMITMENT]
exec.tx::get_num_input_notes
exec.tx::get_num_output_notes
# [num_outputs, num_inputs, OUTPUT_COMMITMENT, INPUT_COMMITMENT]
drop drop dropw dropw
```

Each count occupies one element (`u16`). The input count and commitment cover the whole input set, even inside the first note script. The commitment binds each nullifier and, for notes awaiting authentication, the corresponding note ID.

The output commitment covers the details and metadata of each output created so far. Creating an output changes both the count and the commitment. Funding that note changes the commitment again while the count stays the same. Authentication can still add a [fee note](./fees.md) after the transaction script runs.

### Transaction expiration

`exec.tx::get_expiration_block_delta` pushes one element. Zero means no delta has been set. `exec.tx::update_expiration_block_delta` consumes one element and rejects values outside 1–65,535. The kernel keeps the smallest valid delta requested so far.

```masm
push.100 exec.tx::update_expiration_block_delta
push.10 exec.tx::update_expiration_block_delta
push.50 exec.tx::update_expiration_block_delta
exec.tx::get_expiration_block_delta
u32lte.10 assert.err="expiration exceeds ten blocks"
```

Starting with no limit, the delta becomes 100, then 10. The request for 50 succeeds but leaves 10 in force. With reference block 100, the last permitted inclusion block is 110. An earlier limit of 5 would still apply, which is why the assertion checks an upper bound.

Some standard procedures, including the basic transfer allowlist and blocklist policies, call `miden::standards::expiration::apply_default` to cap the delta at 20 blocks. Other procedures can request tighter limits.

## Transaction scripts

[Transaction Scripts](./transaction-scripts.md) shows how a script calls a wallet. For a runnable test of expiration, see [MASM Transaction Scripts](../masm/transaction-scripts.md). For account-level checks, see [Authentication](../accounts/authentication.md) and [Rate limiting](../patterns.md#rate-limiting).
