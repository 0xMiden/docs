---
title: Tutorials
sidebar_position: 0
pagination_prev: null
---

# Tutorials

Hands-on walkthroughs for building on Miden. The [tutorials](https://github.com/0xMiden/tutorials) repo contains Rust and TypeScript recipes and the Miden Bank MASM example with MockChain tests. Each guide states the environment and prerequisites needed to run its examples.

## Pick a path

<CardGrid cols={3}>
  <Card title="Miden Bank" href="./miden-bank/" eyebrow="Walkthrough · MASM">
    Write a bank in Miden Assembly. Test deposits, refusals and P2ID withdrawals locally in nine parts.
  </Card>
  <Card title="Rust recipes" href="./recipes/rust/" eyebrow="Rust client">
    Create an account, send tokens, or read a counter on another account.
  </Card>
  <Card title="Web recipes" href="./recipes/web/" eyebrow="TypeScript">
    Set up the Web SDK, build a React wallet, or create several notes in one transaction.
  </Card>
  <Card title="Miden node setup" href="./miden_node_setup" eyebrow="Network">
    Connect to Testnet or configure your client for a local network.
  </Card>
  <Card title="Bridging" href="./recipes/web/bridging_with_epoch_tutorial" eyebrow="Recipe · TypeScript">
    Bridge assets between Miden and EVM chains (Sepolia testnet) with the Epoch protocol intent SDK.
  </Card>
</CardGrid>

## Testing and debugging {#development-helpers}

<CardGrid cols={3}>
  <Card title="Testing with MockChain" href="./helpers/testing" eyebrow="Rust tests">
    Run transactions locally and check how they change account storage.
  </Card>
  <Card title="Debugging" href="./helpers/debugging" eyebrow="Assertions">
    Inspect the MASM stack to find out why an assertion failed.
  </Card>
  <Card title="Common pitfalls" href="./helpers/pitfalls" eyebrow="Quick reference">
    Check argument order, storage map keys, and empty transactions.
  </Card>
</CardGrid>

## Prerequisites

- For Miden Bank, use Rust 1.100.1 and Cargo. Other guides may require the [Miden toolchain](../get-started/setup/installation).
- Basic familiarity with Rust (or TypeScript for the client examples).
- Understanding of the [core concepts](../smart-contracts/) — accounts, notes, transactions.
