---
title: Miden Reference
sidebar_label: Introduction
description: "Explore the Miden protocol, node and virtual machine."
image: /img/og/miden-docs.png
sidebar_position: 0
pagination_next: null
pagination_prev: null
---

<!--
ARCHITECTURE NOTE:
This landing page is the ONLY Reference content in docs/.
Full Reference documentation (Protocol, VM, Node) lives in versioned_docs/
and is populated by ingestion from external source repositories.
DO NOT add protocol documentation files here.
-->

# Miden Reference

Explore the Miden protocol, the virtual machine that executes MASM code, and the node.

## Explore by topic

<CardGrid cols={3}>
  <Card title="Protocol" href="#protocol" eyebrow="Data model">
    Accounts, notes, state model, and transaction semantics.
  </Card>
  <Card title="Miden VM" href="#virtual-machine-miden-vm" eyebrow="Execution">
    STARK-based zkVM, chiplets, and Miden Assembly.
  </Card>
  <Card title="Node" href="#node" eyebrow="Network">
    gRPC API, batch aggregation, and block production.
  </Card>
</CardGrid>

---

## Architecture overview

Miden is a zero-knowledge layer 2 that rethinks blockchain architecture. Instead of a single global state updated sequentially, Miden uses an **actor model** where each account is an independent state machine that executes transactions locally and generates validity proofs.

### Core design principles

| Principle | How Miden achieves it |
|-----------|----------------------|
| **Privacy** | Public accounts and notes publish their full state or details; private variants keep them offchain behind commitments |
| **Parallelism** | Single-account transactions enable concurrent execution without contention |
| **Scalability** | Client-side proving offloads computation; proof aggregation reduces onchain verification |
| **Programmability** | A Turing-complete VM supports arbitrary smart contract logic in accounts and notes |

<Steps>

**Local execution** — Users execute transactions on their devices, consuming input notes and updating account state.

**Proof generation** — The client generates a STARK proof attesting to valid state transitions.

**Note creation** — Transactions produce output notes carrying assets and data to recipients.

**Verification** — The node verifies proofs, updates state commitments, and makes notes available.

</Steps>

---

## Protocol

The protocol layer defines Miden's data structures, state model, and transaction semantics.

### Accounts

Accounts are programmable entities that hold assets and execute code:

- **ID** — immutable identifier committed to a seed and the initial code and storage; it also encodes the account type and asset-callback flag
- **Code** — smart contract logic defining the account's interface
- **Storage** — key-value store with up to 255 slots for persistent data
- **Vault** — container holding fungible and non-fungible assets
- **Nonce** — monotonically increasing counter preventing replay attacks

Account code is composed from **components** — modular building blocks that add capabilities like wallet functionality, token standards, or custom logic.

### Notes

Notes are programmable messages that transfer assets between accounts:

- **Assets** — up to 16 fungible or non-fungible assets carried by the note
- **Recipient** — the serial number, script, and storage that define the consumption conditions
- **Metadata** — sender, note type, tag, and attachment headers and commitment; always public
- **Attachments** — optional public auxiliary data associated with the note

Public notes publish their metadata, attachments, and full note details. Private notes still publish metadata and attachments, but publish only a commitment to the note details; the consumer must obtain those details separately.

### State model

Miden maintains three core databases:

| Database | Structure | Purpose |
|----------|-----------|---------|
| **Accounts** | Sparse Merkle Tree | Maps account IDs to state commitments |
| **Notes** | Merkle Mountain Range | Append-only log of created notes |
| **Nullifiers** | Sparse Merkle Tree | Tracks consumed notes to prevent double-spending |

This separation enables efficient state proofs and supports both public and private modes for accounts and notes.

### Transactions

Transactions are single-account operations that:

1. Consume zero or more input notes
2. Execute account code and optionally a transaction script
3. Update account state (storage, vault, nonce)
4. Produce zero or more output notes

The single-account model means transactions don't contend for shared state, enabling **parallel execution** across the network.

---

## Virtual Machine (miden-vm)

The Miden VM is a STARK-based virtual machine optimized for zero-knowledge proof generation.

### Architecture

- **Stack-based** — operates on a push-down stack of 64-bit prime field elements
- **Turing-complete** — supports loops, conditionals, and recursive procedures
- **Deterministic** — same inputs always produce same outputs (with controlled nondeterminism for advice)

### Core components

| Component | Function |
|-----------|----------|
| **Decoder** | Fetches and decodes instructions, manages control flow |
| **Stack** | 16 directly accessible elements, unlimited depth via memory |
| **Memory** | Random-access read/write storage |
| **Chiplets** | Specialized circuits for cryptographic and bitwise operations |

### Chiplets

Chiplets are co-processors that accelerate common operations:

- **Hash chiplet** — Poseidon2 hashing and Merkle tree operations
- **Bitwise chiplet** — AND, XOR, and other bitwise operations on 32-bit integers
- **Memory chiplet** — efficient random-access memory with read/write tracking
- **Kernel ROM** — secure execution of privileged kernel procedures

### Miden Assembly (MASM)

MASM is the native instruction set with:

- **Field operations** — arithmetic on prime field elements
- **U32 operations** — 32-bit integer arithmetic, bitwise, and comparison
- **Cryptographic operations** — hashing, Merkle proofs, signature verification
- **Control flow** — conditionals, loops, and procedure calls
- **Memory operations** — load/store to local and global memory

---

<!-- Preserve bookmarks to the former Compiler overview and its subheadings. -->
<div id="compiler" className="compiler-archive-links">

For new contracts, use [Miden Assembly](../builder/smart-contracts/masm/index.md).
The [v0.18 Compiler reference](versioned_docs/version-0.18/reference/compiler/index.md) preserves the Rust toolchain guides.
Its <a href="/0.18/reference/#compiler">overview</a> explains the
<a id="components" href="/0.18/reference/#components">components</a> and
<a id="compilation-pipeline" href="/0.18/reference/#compilation-pipeline">compilation pipeline</a>.

</div>

## Node

The node is the network infrastructure that receives transactions and produces blocks.

### Responsibilities

- Receive and validate proven transactions via gRPC
- Aggregate transaction proofs into batches
- Produce blocks with aggregated proofs
- Maintain state databases and serve sync requests

### gRPC API

The node exposes endpoints for:

- **Account queries** — get account details, proofs, and storage
- **Note queries** — retrieve notes by ID or script
- **Block queries** — fetch block headers and contents
- **Sync operations** — synchronize client state with the network
- **Transaction submission** — submit proven transactions

---

import SectionLinks from '@site/src/components/SectionLinks';

<SectionLinks
  title="Build on Miden"
  links={[
    { href: '../builder/get-started/', label: 'Get started', description: 'Install tools, create a wallet, and run your first transaction' },
    { href: '../builder/smart-contracts/', label: 'Smart contracts', description: 'Write account procedures and scripts in Miden Assembly' },
    { href: '../builder/', label: 'Builder documentation', description: 'Tutorials, tools, and guides for developers' },
  ]}
/>
