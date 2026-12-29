---
sidebar_position: 0
title: Quick Start
description: Set up your Miden client, create a wallet, send and consume notes and build your first MASM counter.
pagination_prev: null
---

# Quick Start

Welcome to Miden! This guide gets you up and running with the Miden blockchain by walking through the essential setup and core operations.

## What is Miden?

Miden is a privacy-focused, ZK-based blockchain that uses an actor model where each account is a smart contract. Unlike traditional blockchains where accounts simply hold balances, Miden accounts are programmable entities that can execute custom logic, store data, and manage assets autonomously.

Key concepts you'll encounter:

- **Accounts**: smart contracts that hold assets and execute code
- **Notes**: messages that exchange data and assets between accounts — also programmable
- **Assets**: tokens that can be fungible or non-fungible
- **Privacy**: accounts and notes can be public or private. Private accounts keep their state offchain, while private notes hide their details behind commitments

## Getting started

Before creating or funding an account, [choose your network](../tools/network.md) and keep its client state separate. Then follow these guides in order:

<CardGrid cols={2}>
  <Card title="Installation" href="./setup/installation" eyebrow="1. Set up">
    Set up the CLI, native Rust host or TypeScript client.
  </Card>
  <Card title="CLI basics" href="./setup/cli-basics" eyebrow="2. CLI">
    Essential Miden CLI commands — create and fund your wallet.
  </Card>
  <Card title="Accounts" href="./accounts" eyebrow="3. Programmatic">
    Create and manage Miden accounts programmatically in Rust and TypeScript.
  </Card>
  <Card title="Notes & transactions" href="./notes" eyebrow="4. Transfers">
    Mint, consume and send tokens using public payment notes.
  </Card>
  <Card title="Read storage" href="./read-storage" eyebrow="5. Query">
    Query account storage data and interact with deployed smart contracts.
  </Card>
  <Card title="Your first smart contract" href="./your-first-smart-contract/" eyebrow="6. Build">
    Build a MASM counter and increment note, then test and deploy them with Rust.
  </Card>
</CardGrid>
