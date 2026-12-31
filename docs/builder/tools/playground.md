---
title: Playground
sidebar_position: 3
description: "Browser-based sandbox for building Miden smart contracts and interacting with accounts, notes, and transactions — no local tooling required."
---

# Miden Playground

Edit Miden Assembly (MASM) and test smart contracts in your browser. The Playground sends your source to the server for compilation, so use code you can share. Some examples create accounts on Testnet.

<CardGrid cols={2}>
  <Card title="Open the Playground ↗" href="https://playground.miden.xyz/" eyebrow="External · playground.miden.xyz">
    Launch a tutorial, open an example, or create a testnet sandbox.
  </Card>
  <Card title="Miden VM reference" href="../../reference/#virtual-machine-miden-vm" eyebrow="Reference · MASM">
    Instruction set, stack semantics, chiplets, and assembler behaviour.
  </Card>
</CardGrid>

## What you can do

<CardGrid cols={3}>
  <Card title="Edit a component" eyebrow="MASM editor">
    Open **Counter Contract**. Under **Components**, select **counter-account** and inspect `increment_count`.
  </Card>
  <Card title="Compile a package" eyebrow="Workspace">
    Select **Compile** and check the console. Compiling updates the workspace package. The deployed account keeps its existing code.
  </Card>
  <Card title="Run transactions" eyebrow="Testnet sandbox">
    Create or import accounts and notes, invoke account procedures, consume notes, and inspect transactions.
  </Card>
</CardGrid>

<Callout variant="tip" title="When to move to a local project">
Move to a local project when you need version control, automated tests or a custom deployment workflow.
</Callout>

## Related

<CardGrid cols={3}>
  <Card title="First smart contract" href="../get-started/your-first-smart-contract/" eyebrow="Tutorial">
    Build a MASM counter and increment note with the native Rust host.
  </Card>
  <Card title="MASM migration changes" href="../migration/masm-changes" eyebrow="Migration">
    Check dynamic dependencies and handle library compilation errors in the browser.
  </Card>
  <Card title="Smart contracts reference" href="../smart-contracts/" eyebrow="Reference">
    Accounts, notes, transactions, and the Rust SDK surface.
  </Card>
</CardGrid>
