---
sidebar_label: Introduction
sidebar_position: 0
pagination_next: null
---

# Build on Miden

Miden is a zero-knowledge layer 2 where every account is an independent state machine and state is private by default. You write account procedures and note scripts in Miden Assembly (MASM). Your client executes and proves transactions locally, and the network verifies each proof without seeing your private state.

This is the developer's entry point. **New to Miden?** Start with [Get started](./get-started/) to install the toolchain and send your first transaction, then build [Your first smart contract](./get-started/your-first-smart-contract/), and dip into the [Reference](../reference/) when you want to know how it all works underneath. Already oriented? Jump straight to any section below.

## Start here

<CardGrid cols={2}>
  <Card title="Get started" href="./get-started/" eyebrow="Install & run">
    Install midenup, create a wallet, and send your first transaction — in under ten minutes.
  </Card>
  <Card title="Your first smart contract" href="./get-started/your-first-smart-contract/" eyebrow="Tutorial">
    Write a MASM counter and increment note, then deploy them with the Rust client.
  </Card>
</CardGrid>

<Callout variant="tip" title="Testnet & faucet">
Building against the public testnet? Grab free test assets from the [faucet](https://faucet.testnet.miden.io/), and find every public endpoint — RPC, block explorer, status — on the [Network](./tools/network) page.
</Callout>

## Build

<CardGrid cols={2}>
  <Card title="Smart contracts" href="./smart-contracts/" eyebrow="Reference">
    Write account procedures and scripts in MASM and test them from a Rust host.
  </Card>
  <Card title="Tutorials" href="./tutorials/" eyebrow="Walkthroughs">
    Real-world examples: the Miden Bank, private multisig, custom note scripts.
  </Card>
  <Card title="Development helpers" href="./tutorials/#development-helpers" eyebrow="How-to">
    Testing, debugging, and common pitfalls when writing Miden programs.
  </Card>
  <Card title="Tools" href="./tools/" eyebrow="Clients & CLI">
    Rust, Web, and React SDKs · playground · block explorer · CLI.
  </Card>
</CardGrid>

## Ship

<CardGrid cols={2}>
  <Card title="Migration" href="./migration/" eyebrow="v0.18 → v0.19">
    Upgrade your client to sync past the Testnet quorum change and keep your existing store.
  </Card>
  <Card title="Miden Guardian" href="./miden-guardian/" eyebrow="Account state">
    Backup, sync, and coordinate private account state across devices.
  </Card>
  <Card title="Private multisig" href="./miden-guardian/reference/multisig-sdk" eyebrow="Solutions">
    Multi-party threshold signature workflows powered by Guardian.
  </Card>
</CardGrid>

## Reference

<CardGrid cols={2}>
  <Card title="FAQ" href="./faq" eyebrow="Questions">
    Frequently asked questions about Miden.
  </Card>
  <Card title="Glossary" href="./glossary" eyebrow="Terminology">
    Key terms and definitions used throughout the docs.
  </Card>
</CardGrid>

## Community

- [Telegram](https://t.me/BuildOnMiden) — technical discussion
- [GitHub](https://github.com/0xMiden) — source code
- [Roadmap](https://miden.xyz/roadmap) — what's coming next

import SectionLinks from '@site/src/components/SectionLinks';

<SectionLinks
  title="Explore the reference"
  links={[
    { href: '../reference/', label: 'Architecture overview', description: 'Actor model, state design, and protocol fundamentals' },
    { href: '../reference/#protocol', label: 'Protocol reference', description: 'Accounts, notes, state model, and transaction semantics' },
    { href: '../reference/#virtual-machine-miden-vm', label: 'Virtual machine', description: 'STARK-based VM, chiplets, and Miden Assembly' },
  ]}
/>

---

Licensed under the [MIT License](http://opensource.org/licenses/MIT).
