---
title: "What are Transactions?"
sidebar_position: 0
description: "Transactions are Miden's execution unit — they consume input notes and produce output notes, executed locally and proven before submission."
---

# What are Transactions?

Transactions are the execution unit in Miden. Every state change — transferring assets, updating storage, minting tokens — happens inside a transaction. Each transaction runs against a single account, consumes zero or more input notes, and produces zero or more output notes.

For a user transaction, the client can execute the code locally and prove the result. The client seals the inputs and submits them with the proof and public state updates. Private account data and the execution trace stay offchain. A network transaction builder can also execute a transaction for a network account. See the [transaction design](../../../reference/protocol/transaction.md).

## Anatomy of a transaction

| Element | Description |
|---------|-------------|
| **Account** | The single account this transaction mutates — its storage, vault, and nonce |
| **Input notes** | Zero or more notes being consumed — their scripts run and explicitly remove any assets they move |
| **Output notes** | Zero or more notes being created — carrying assets and scripts for future consumption |
| **Transaction script** | Optional logic that runs once after all input note scripts |
| **Block reference** | The chain state the transaction executes against — provides block number, timestamp, and commitments |

A transaction can only modify one account. To transfer an asset between accounts, one account creates a note and the other consumes it in a separate transaction.

## Transaction lifecycle

```
┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐
│  Build   │────▶│ Execute  │────▶│  Prove   │────▶│  Submit  │────▶│  Verify  │
│          │     │          │     │          │     │          │     │          │
│ Assemble │     │ VM runs  │     │ ZK proof │     │ Proof +  │     │ Network  │
│ tx inputs│     │ locally  │     │ generated│     │ sealed   │     │ updates  │
│          │     │          │     │          │     │ inputs   │     │ state    │
└──────────┘     └──────────┘     └──────────┘     └──────────┘     └──────────┘
```

1. **Build** the transaction. Choose the account, reference block and input notes. Supply any script, arguments and advice inputs.
2. **Execute** it in the Miden VM. The kernel prepares the initial state, runs each input note script in order and then runs the optional transaction script. These scripts can call account procedures. In the epilogue the kernel runs account authentication and checks the final state, including asset conservation.
3. **Prove** the successful execution. The client can generate a zero-knowledge proof locally or use a delegated prover.
4. **Submit** the proof, sealed inputs and public updates, including the account commitment, output note commitments and nullifiers for consumed notes.
5. **Verify** the proof on the network. The transaction's effects take hold when the network includes it in a batch and commits the block.

## The transaction context

A MASM script can read the reference block, inspect input notes and call procedures on the executing account to update storage, move assets or create output notes. For example, a note can require a minimum block number before its recipient can claim it.

```masm
use miden::protocol::tx

@note_script
pub proc main
    dropw
    exec.tx::get_reference_block_number
    u32gte.100 assert.err="claim starts at block 100"
end
```

This example assumes a data-only note with no assets. It discards its argument word with `dropw`. The block check rejects reference block 99 and accepts 100. The executor selects the reference block, so its number can lag the chain tip. See [The tx Module](./transaction-context.md) for block queries and expiration limits.

## What happens when execution fails

Suppose an account procedure expects a positive `u32` amount on top of the stack. This check leaves the amount in place for the transfer.

```masm
u32assert
dup neq.0 assert.err="amount must be positive"
```

With a zero amount, the assertion stops execution. The client receives an execution error and cannot produce a valid proof for that run. Nothing is submitted, no state changes commit and no [protocol transaction fee](./fees.md) is paid. Local computation still costs resources. An EVM transaction that reverts onchain can consume gas and leave a public record.

A script can also return successfully and still produce an **empty transaction**. The kernel rejects it if no input notes were consumed and the account state is unchanged after authentication. A branch that skips every write can trigger this error. An authentication procedure that increments the nonce already changes the account. See [Empty Transaction](../../tutorials/helpers/pitfalls.md#empty-transaction-no-state-change-no-notes).

## How transactions differ from EVM transactions

| | EVM | Miden |
|---|---|---|
| **Execution** | Every validator re-executes the transaction | Client executes locally, then submits the proof and sealed inputs |
| **Scope** | Can call multiple contracts in one tx | One transaction mutates one account, with transfers via notes |
| **Privacy** | All inputs, state reads, and call traces are public | The client seals private inputs before submission. The network verifies the proof and state commitments |
| **Failure** | Onchain revert, gas consumed, visible trace | Failed execution produces no proof or onchain fee |
| **Parallelism** | Transactions touching same state must serialize | Single-account scope enables parallel execution |
| **Authentication** | `msg.sender` set by protocol | The account authentication procedure verifies the configured scheme, such as Falcon-512 Poseidon2 or ECDSA K256 Keccak |
