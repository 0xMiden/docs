---
title: "Miden Smart Contracts"
description: "Build Miden smart contracts in Miden Assembly (MASM) for mainnet production, with the Rust SDK in active development as the long-term direction."
pagination_prev: null
---

# Miden Smart Contracts

This section covers the developer-facing paths for building smart contracts on Miden: an authoring guide for **Miden Assembly (MASM)** (the supported path for mainnet production today) and **Rust** (in active development as the long-term direction), plus the [Miden Standards](./standards/) library of reusable components callable from either.

:::tip Building for mainnet?
Miden mainnet supports smart contracts authored in **Miden Assembly (MASM)** today. The Rust SDK is in active development and will become the default authoring path once it ships v1. For production deployments now, see [MASM Smart Contracts](./masm/).
:::

New to Miden? [Build a counter](../get-started/your-first-smart-contract/index.md) and test it locally. Then follow the [Miden Bank tutorial](../tutorials/miden-bank/) to combine an account, two note scripts and a transaction script in MASM.

## Sections

<CardGrid cols={2}>
  <Card title="Overview" href="./overview" eyebrow="Model">
    How accounts, notes, transactions, and components fit together. Concepts apply regardless of authoring language.
  </Card>
  <Card title="MASM projects" href="./masm/" eyebrow="Hands-on guides">
    Set up, run, test and debug small MASM projects.
  </Card>
  <Card title="Rust SDK" href="./rust/" eyebrow="In development">
    Compare the Rust SDK with MASM and find examples that use Rust on the host.
  </Card>
  <Card title="Miden Standards" href="./standards/" eyebrow="Reusable libraries">
    Standard components, note scripts, faucet policies, and MASM modules. Callable from MASM or Rust.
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
  <Card title="Rust SDK API" href="https://docs.rs/miden/latest/miden/" eyebrow="docs.rs">
    Explore the miden crate for writing contracts in Rust.
  </Card>
</CardGrid>
