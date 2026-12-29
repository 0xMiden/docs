---
title: "Miden Smart Contracts"
description: "Write smart contracts in Miden Assembly (MASM) and use native Rust to assemble, test and deploy them."
pagination_prev: null
---

# Miden Smart Contracts

Write account procedures, note scripts and transaction scripts in **Miden Assembly (MASM)**. A native Rust host assembles the code, supplies inputs and runs transactions. You can reuse [Miden Standards](./standards/) for common tasks such as authenticating a wallet or sending a payment.

New to Miden? [Build a counter](../get-started/your-first-smart-contract/index.md) and test it locally. Then follow the [Miden Bank tutorial](../tutorials/miden-bank/) to combine an account, two note scripts and a transaction script in MASM.

## Sections

<CardGrid cols={2}>
  <Card title="Overview" href="./overview" eyebrow="Model">
    How accounts, notes, transactions, and components fit together.
  </Card>
  <Card title="MASM projects" href="./masm/" eyebrow="Hands-on guides">
    Set up, run, test and debug small MASM projects.
  </Card>
  <Card title="Rust host examples" href="./rust/" eyebrow="Client and testing">
    Load MASM packages, construct notes and test transactions with MockChain.
  </Card>
  <Card title="Miden Standards" href="./standards/" eyebrow="Reusable libraries">
    Reuse account components, note scripts, faucet policies and MASM modules.
  </Card>
</CardGrid>

## Contract guides {#inside-the-rust-sdk}

Learn how MASM procedures and scripts interact with accounts, notes and transactions. The examples use native Rust to assemble packages, supply inputs and test transactions on MockChain.

<CardGrid cols={3}>
  <Card title="Accounts" href="./accounts/" eyebrow="State & code">
    Components, storage, custom types, operations, cryptography, and authentication.
  </Card>
  <Card title="Notes" href="./notes/" eyebrow="Programmable messages">
    Programmable UTXOs for asset transfers.
  </Card>
  <Card title="Transactions" href="./transactions/" eyebrow="Execution">
    Transaction context, scripts, and the advice provider.
  </Card>
  <Card title="Cross-component calls" href="./cross-component-calls" eyebrow="Composition">
    Call account procedures from notes and read another account's state.
  </Card>
  <Card title="Types" href="./types" eyebrow="Primitives">
    Read stack layouts for field elements, words, account IDs, and assets.
  </Card>
  <Card title="Patterns" href="./patterns" eyebrow="Recipes">
    Access control, rate limiting, fixed spending allowances, and anti-patterns.
  </Card>
</CardGrid>

## Reference

<CardGrid cols={2}>
  <Card title="MASM instruction reference" href="../../reference/miden-vm/user_docs/assembly/" eyebrow="Miden VM">
    Look up instructions, stack effects and control flow.
  </Card>
  <Card title="Rust client" href="../tools/clients/rust-client/" eyebrow="Host">
    Create accounts, execute transactions and submit proofs.
  </Card>
</CardGrid>
