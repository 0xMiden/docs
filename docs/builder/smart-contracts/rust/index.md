---
title: "Rust Smart Contracts"
description: "Author Miden smart contracts in Rust — the long-term direction for Miden development, currently in active development."
---

# Rust Smart Contracts

The Rust SDK is the long-term direction for Miden smart-contract development: define account components, note scripts, and transaction scripts in idiomatic `#![no_std]` Rust with typed storage, attribute macros, and client-side proving. The SDK compiles to Miden Assembly (MASM) under the hood, so the same execution model and standards library apply.

:::caution Currently in active development
The Rust SDK is being actively developed and is **not yet production-ready for mainnet**. For production deployments today, write contracts in [Miden Assembly (MASM)](../masm/) — the supported path Miden mainnet verifies. Use the Rust SDK for prototyping, experimentation, and exploration of the long-term direction.
:::

## Rust host examples {#inside-the-rust-sdk}

These guides use MASM for the code that runs in the VM. The Rust host assembles the packages, builds accounts and notes, and runs transactions on MockChain.

<CardGrid cols={3}>
  <Card title="Accounts" href="../accounts/components" eyebrow="State & code">
    Initialize the counter's storage and build an account from its MASM package.
  </Card>
  <Card title="Notes" href="../masm/note-scripts#3-compile-the-script-and-construct-a-note" eyebrow="Programmable messages">
    Build a data-only note that changes a setting from 7 to 42.
  </Card>
  <Card title="Transactions" href="../transactions/transaction-scripts#example-basic-wallet-tx-script" eyebrow="Execution">
    Supply the inputs for a wallet transfer and check the resulting note.
  </Card>
  <Card title="Cross-component calls" href="../cross-component-calls#calling-foreign-accounts" eyebrow="Composition">
    Supply the counter's state for a read from another account.
  </Card>
  <Card title="Types" href="../types" eyebrow="Primitives">
    Convert field elements, words, and assets between Rust and MASM.
  </Card>
  <Card title="Patterns" href="../patterns#spending-policy" eyebrow="Recipes">
    Build and test an account with fixed spending allowances.
  </Card>
</CardGrid>

## When to choose Rust vs MASM today

| Concern | Rust SDK | MASM |
|---|---|---|
| **Mainnet production** | In active development | [Supported today](../masm/) |
| **Ergonomics** | Familiar Rust idioms, type-checked storage, attribute macros | Stack-based assembly, explicit control |
| **Compilation target** | Compiles via Wasm → MASM | Directly authored |
| **Use case** | Long-term default once mature; prototyping and exploration today | Production contracts for mainnet |

Both authoring paths share the same [Miden Standards](../standards/) library — standard components, notes, and faucet policies are callable from either.

## Related pages

- [MASM Smart Contracts](../masm/) — the path mainnet supports today.
- [Miden Standards](../standards/) — reusable building blocks callable from Rust or MASM.
- [Smart Contracts → Overview](../overview) — execution model and lifecycle (concepts apply to both authoring paths).
- [API reference on docs.rs](https://docs.rs/miden/latest/miden/) — full Rust SDK API documentation.
