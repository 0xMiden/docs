---
title: "What is a Miden Smart Contract"
sidebar_position: 1
description: "Miden's execution model, account structure, note system, and transaction lifecycle."
---

# What is a Miden Smart Contract

A Miden smart contract is code that runs in the Miden VM. A wallet, for example, is an account with procedures for receiving and spending assets. A payment note carries its own script that decides which account can claim those assets. Both programs run when the recipient consumes the note.

Write the procedures and scripts in **Miden Assembly (MASM)**. The [Quick Start](../get-started/your-first-smart-contract/index.md) pairs a counter account with a note that increments it. [Miden Bank](../tutorials/miden-bank/) uses the same model for deposits and withdrawals.

## What makes Miden different

[Ethereum full nodes](https://ethereum.org/developers/docs/nodes-and-clients/) execute the transactions in each block. Miden is a zero-knowledge layer 2 where your client can execute a transaction and generate the proof locally. The network checks that proof and the public transaction data before accepting the update.

Each transaction has one **native account**. That is the only account whose state the transaction can change.

- **Privacy.** A private account can keep its code, storage and vault offchain. The network tracks a commitment to its state. Public accounts publish their state.
- **Parallel execution.** Clients can execute transactions on independent accounts at the same time. Updates to the same account must agree on the order of its states.
- **Verification.** The network can verify a proof without repeating the full computation. The transaction still has to meet the network's [fee requirements](./transactions/fees.md).

## The compilation pipeline

MASM is the Miden VM's assembly language. In the counter project, you write the account procedures and the note script in MASM. A native Rust program on the host reads each `miden-project.toml`, resolves the declared dependencies and assembles the corresponding `.masm` file directly.

```text
counter_account.masm  →  counter-account.masp  →  account procedures
increment_note.masm   →  increment-note.masp   →  note script
```

A Miden Assembly Package (`.masp`) carries assembled code, a manifest of exports and dependencies, and any attached metadata. The host adds the counter's storage schema to the account package before it registers that package and assembles the note. The note can then refer to the exact procedures it needs.

These two packages are libraries. The client uses them to construct the account and the note. During a transaction the VM runs the transaction kernel, which invokes the relevant scripts and account code. A [standalone MASM program](./masm/first-project.md) with a `begin … end` entry point can run in the VM without that transaction context.

## The account model

Every wallet, application and token issuer is an **account**. Each has four parts.

| Part | Purpose |
| --- | --- |
| **Code** | Components define the procedures that the account exposes. |
| **Storage** | Up to 255 named slots hold individual values or maps. |
| **Vault** | The account holds fungible and non-fungible assets here. |
| **Nonce** | A counter distinguishes successive account states and helps prevent replay. |

### Components

A **component** is a reusable module that defines a set of procedures and any storage slots they need. You can install the same component on many accounts. Each account keeps its own state.

A wallet can combine a component that handles assets with a separate component that authenticates transactions. Here is how the standard wallet receives an asset.

```masm
use {Asset} from miden::protocol::types
use miden::protocol::native_account

# Inputs:  [ASSET_ID, ASSET_VALUE, pad(8)]
# Outputs: [pad(16)]
@account_procedure
pub proc receive_asset(asset: Asset)
    exec.native_account::add_asset
    dropw
end
```

Read the stack from left to right, with the top first. The asset ID and value each take four elements. `pad(8)` marks the eight unused positions in the call. `exec.native_account::add_asset` updates the vault and returns the resulting value word. `dropw` discards those four elements because the caller needs no result.

`@account_procedure` marks a callable procedure. The account's [authentication policy](./accounts/authentication.md) determines whether to authorize the transaction. To use the standard payment flow, install `BasicWallet` or re-export its `receive_asset` as in the [spending policy](./patterns.md#spending-policy). Standard notes call the procedure by its code root, so a different implementation with the same name can fail to match.

## Notes as UTXOs

A sender's transaction cannot write directly to the recipient's vault. It creates a **note** carrying the assets. Like an [unspent transaction output (UTXO) in Bitcoin](https://developer.bitcoin.org/devguide/transactions.html#introduction), a note can serve as an input to a later transaction exactly once.

For example, the sender creates a Pay to ID (P2ID) note carrying 100 tokens. When the recipient consumes it, the note script checks the consuming account's ID before calling the wallet to receive the tokens.

```text
Sender's vault  →  P2ID note with 100 tokens  →  Recipient's vault
```

The note's **assets** hold the payment, its **script** enforces the claim conditions, and its **storage** supplies data such as the target ID. A note can also carry a command without assets, as the increment note does. Once consumption commits, the network records the note's nullifier to prevent a second spend. See [What are Notes?](./notes/introduction.md).

## Transaction flow

```mermaid
flowchart LR
    A[Build transaction] --> B[Execute in VM]
    B --> C[Generate proof]
    C --> D[Submit proven transaction]
    D --> E[Verify]
    E --> F[Commit state]
```

1. **Build.** The client selects the account, input notes, reference block and optional transaction script.
2. **Execute.** The VM runs the input note scripts, then the transaction script if present. The kernel invokes the account's authentication procedure and checks the resulting changes.
3. **Prove.** A prover generates a proof of the successful execution.
4. **Submit.** The client submits the proof together with the transaction's public data, including state commitments, input nullifiers and output note information.
5. **Verify and commit.** The network verifies the proof and checks that the account state and notes are still available. When the block commits, the network records the account update, spent nullifiers and new notes.

:::info Privacy
Account and note visibility are separate choices. For example, a public account can create a private note. Its recipient needs the note details offchain to consume it.
:::

## What "proof generation fails" means

Suppose a procedure requires a positive amount. After checking that the amount fits its allowed range, leave it on top of the stack and check that it is nonzero.

```masm
dup neq.0 assert.err="amount must be positive"
```

For `7`, `dup` copies the amount and `neq.0` turns the copy into `1`. The assertion consumes that flag and execution continues with `7`. For `0`, the flag is `0` and execution stops at the assertion. With source information the client can report `amount must be positive`.

An Ethereum transaction can appear in a block even if execution reverts. Its [receipt records the failure](https://eips.ethereum.org/EIPS/eip-658). Here the assertion fails on the client **before proving or submission**. The client has no successful execution to prove. No state changes commit and no failed transaction appears onchain. You can correct the amount and run the transaction again.

An [empty transaction](../tutorials/helpers/pitfalls.md#empty-transaction-no-state-change-no-notes) fails a different check. A complete transaction must change the account state or consume at least one note. A nonce increment during authentication counts as a state change.

## Account types

`AccountType` controls state visibility. The components determine what an account can do.

| Type | State available onchain |
| --- | --- |
| `AccountType::Private` | A commitment to the state. The owner maintains the full state offchain. |
| `AccountType::Public` | The account's code, storage and vault are publicly available. |

For example, a wallet typically combines `BasicWallet` with an authentication component. A token issuer can use `FungibleFaucet` with its chosen token policies.

## Where to go next

| Guide | What you'll learn |
| --- | --- |
| [MASM Smart Contracts](./masm/index.md) | Assemble, execute and debug your first programs |
| [Miden Standards](./standards/index.md) | Reuse existing wallet, note and faucet procedures |
| [Components](./accounts/components.md) | Combine account procedures and storage |
| [Storage](./accounts/storage.md) | Read and write values and maps |
| [Custom Types](./accounts/custom-types.md) | Represent application data at procedure boundaries |
| [Account Operations](./accounts/account-operations.md) | Work with account state and the vault |
| [Notes](./notes/introduction.md) | Create and consume programmable outputs |
| [Transactions](./transactions/introduction.md) | Coordinate scripts, account calls and host inputs |
| [Authentication](./accounts/authentication.md) | Authorize transactions and prevent replay |
| [Cross-Component Calls](./cross-component-calls.md) | Call a counter from a note and read a foreign account |
| [Types](./types.md) | Read field elements, words, IDs and assets on the stack |
| [Patterns](./patterns.md) | Enforce permissions, rate limits and fixed spending allowances |

Follow the [Miden Bank Tutorial](../tutorials/miden-bank/) to implement deposits and withdrawals in MASM and test them on MockChain.
