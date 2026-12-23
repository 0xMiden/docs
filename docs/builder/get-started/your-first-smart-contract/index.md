---
sidebar_position: 1
title: Your First Smart Contract
description: Build a counter and an increment note in Miden Assembly, then deploy and test them with a native Rust client.
---

# Your First Smart Contract

A wallet publishes a note. A counter account consumes it. When the transaction commits, the counter reads `1`. In this guide you'll write the two programs that make this happen and check what changes on the chain.

## What You'll Learn

- Define a named storage map and expose two account procedures in Miden Assembly (MASM).
- Call those procedures from a note and verify the result before the transaction can succeed.
- Assemble both packages from source and load them in a Rust client.
- Fund the accounts, publish the note, wait for both transactions to commit and read the updated count.
- Test two increments on MockChain and see what happens when the wrong account tries to consume the note.

## What We'll Build

The **counter component** stores one field element under a fixed key. Its `get_count` procedure reads the value. Its `increment_count` procedure adds one, writes the result and returns it.

The **increment note** runs when an account consumes it. It reads the count, calls the increment procedure and checks the final state. A wallet without the counter procedures cannot execute those calls.

The **Rust host** assembles the two MASM programs and runs the client and tests. The React example uses the same packages, slot and key.

## Prerequisites

Follow [Installation](../setup/installation.md#rust-project) for Rust 1.100.1 and the MASM counter template. You can assemble and test the contracts without a running node. The deployment chapter uses a [local network with a funding service](../../tools/clients/local-node-testing.md#start-a-local-node). You can run the tests first if you are working offline with cached dependencies.

You don't need prior MASM experience. If accounts or notes are new to you, start with [Accounts](../accounts.md) and [Notes and Transactions](../notes.md).

## Guide Structure

1. [Create Your Project](./create.md) and trace the storage layout, stack and package dependencies.
2. [Deploy Your Contract](./deploy.md) and read the result after publication and consumption.
3. [Test Your Contract](./test.md) and check the committed state after each block.

For help, compare your files with the examples under `contracts/` and `integration/` or ask in [Build On Miden](https://t.me/BuildOnMiden).
