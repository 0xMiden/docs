---
title: "Rust hosts for MASM contracts"
description: "Assemble MASM packages, build accounts and notes, and test transactions with a native Rust host."
---

# Rust hosts for MASM contracts {#rust-smart-contracts}

In the [counter project](../../get-started/your-first-smart-contract/index.md), the account procedure and increment note run in the VM. You write both in [Miden Assembly (MASM)](../masm/). The Rust program runs on your computer. It assembles the two packages, creates the accounts and checks the counter after each transaction.

## Rust host examples {#inside-the-rust-sdk}

Use these examples to connect your MASM code to a client or a MockChain test.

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

## Where to put the code {#when-to-choose-rust-vs-masm-today}

Put the rules a transaction must enforce in MASM. For example, an account procedure checks who may change a storage slot. The Rust host can check inputs before submission and read the slot afterwards. A caller can use a different host, so the procedure must enforce the rule itself.

## Related pages

- [Port the v0.19 Rust counter to MASM](../../migration/rust-to-masm.md) and check the result on MockChain.
- [Rust client recipes](../../tutorials/recipes/rust/) cover account creation, deployment and network submission.
- [Miden Standards](../standards/) provides MASM procedures and Rust constructors for accounts and notes.
- [Smart Contracts overview](../overview) explains the execution model and lifecycle.
