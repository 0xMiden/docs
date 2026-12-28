---
sidebar_position: 2
title: "Debugging Guide"
description: "Trace the MASM operand stack, reproduce a failing assertion in MockChain and check a Miden Bank withdrawal."
---

# Debugging Guide

Find the first instruction where the stack differs from what you expected. Start with the same account, notes and arguments on MockChain. If the script fails to assemble, fix that error first. No instruction has run yet.

## Inspecting the Stack {#printing-debug-markers}

These tests use a separate project from the Quick Start counter. [Set up the transaction lab](../../smart-contracts/masm/transaction-scripts.md#run-the-example) with Rust 1.98.1, then run the two [Debugging MASM](../../smart-contracts/masm/debugging) tests from `docs/tests/masm/transaction-lab`. The lockfile pins the VM to 0.36.7 and the transaction crates to 0.19.0.

```bash
cargo +1.98.1 test --locked --test debugging -- --nocapture
```

Both tests should pass. The first checks that the assembler rejects `pus.10` and accepts `push.10`. The second runs this transaction script, catches the expected failure and runs a repair.

```masm
use miden::core::debug
@transaction_script
pub proc main
    dropw
    push.10
    exec.debug::print_stack
    eq.11 assert.err="expected expiry delta 11"
end
```

`dropw` discards the argument word. The [stack printer](../../tools/clients/rust-client/debug-output) emits an event without consuming the value you want to inspect. MockChain's transaction host prints the stack, and `--nocapture` makes the output visible during the test. Look for index 0, the top of the stack. The step number can change.

```text
├──  0: 10
├──  1: 0
```

For the variations below, copy the script into the [`case.masm` test in Common Pitfalls](./pitfalls). Leave `tests/debugging.rs` intact. Its test expects the first execution to fail and repairs the script by replacing the text `eq.11`.

To trace a branch, replace the unconditional printer in your copy with these instructions. The condition consumes a copy of the value, so the original remains available for the comparison.

```masm
dup eq.0
if.true
    exec.debug::print_stack
end
```

Run with `push.10` and `eq.10`. The branch stays silent. Change both to `push.0` and `eq.0` to see the stack with zero on top.

## Using assert_eq

In the original failing script, `eq.11` consumes 10 and leaves 0 (false). The next instruction consumes that flag and aborts execution. Look for the message attached to the assertion.

```text
assertion failed with error message: expected expiry delta 11
```

The original test changes `eq.11` to `eq.10` and reassembles the script. To keep the value after checking it, restore `push.10` in your copy and replace the entire comparison and assertion line with the following instructions. The original 10 stays on the stack until the final `drop`.

```masm
dup push.10 assert_eq.err="unexpected delta"
# [10, ...]
drop
```

`assert_eq` compares and consumes two field elements. Use `assert_eqw` to compare and consume two entire words, as in the [P2ID script root check](./pitfalls#p2id-script-root).

## Narrowing Down Failures

1. Share a `DefaultSourceManager` between `CodeBuilder::with_source_manager` and the transaction builder's `.with_source_manager`. Keep the script package's debug information so the executor can report the source location and assertion message.
2. Print the stack immediately before and after the suspect call. Compare it with the procedure's input and output comments. If the second print is missing, look for the first error inside the call.
3. Assert the exact value at that boundary. In the native test, check the specific error message so an unrelated failure cannot make the test pass. Rerun the repaired case against the same starting state.

For breakpoints and stepping, use [interactive DAP debugging](../../tools/clients/rust-client/debugging). You can also [record a session for offline replay](../../tools/clients/rust-client/debugging#recording-a-session-for-offline-replay).

### Example

In [Miden Bank](../miden-bank/08-complete-flows.md), the transaction script runs after the withdrawal note. To check the ledger at that point, call the bank's getter with the depositor and asset already on the stack.

```masm
call.bank_account::get_depositor_balance
eq.500 assert.err="unexpected ledger balance"
dropw dropw drop
```

Pushing the depositor and asset raises the stack depth from 16 to 26. The [account call](./pitfalls#exported-procedure-argument-limit-4-words) replaces the top 16 elements and preserves the depth. The comparison and assertion consume the balance. Then `dropw dropw drop` removes nine more elements to restore the depth to 16.

Run `cargo test --locked -p integration --test flows -- --nocapture` in the Part 8 lab. The deposit credited 1,000 units and the withdrawal debited 500. In `integration/tests/flows.rs`, change only the expected amount passed to `check_ledger` from 500 to 501. Rerun the test and look for `unexpected ledger balance`. Restore 500 and check that both public and private payments pass.

If the check fails with 500, insert `exec.debug::print_stack` just after the getter and import `miden::core::debug` in the script. A zero at index 0 can mean a missing entry. Compare the account ID limbs and the encoded asset ID with the [native map key](./pitfalls#storage-map-key-consistency) before investigating the subtraction.

## Limitations

- A printer needs a host that handles its event. It adds execution work and can expose values in logs. Use synthetic data and remove temporary printers after diagnosis.
- Remove checks for test-specific values such as 500. Keep assertions that enforce contract rules, including the bank's balance check before a withdrawal.
