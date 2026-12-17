---
sidebar_position: 9
title: "VM & Assembler Changes"
description: "Review VM patch updates that affect sparse Merkle paths, tracing and the reproducibility of compiled packages."
---

# VM & assembler changes

The [Rust client v0.19.1 lockfile](https://github.com/0xMiden/rust-sdk/blob/v0.19.1/Cargo.lock) still uses VM and crypto crates **0.36.2**. The [Web SDK v0.19.1](https://github.com/0xMiden/web-sdk/blob/v0.19.1/Cargo.lock) resolves them to **0.36.3** and [node v0.18.4](https://github.com/0xMiden/node/blob/v0.18.4/Cargo.lock) to **0.36.6**. Check your own `Cargo.lock`. If these dependencies did not change, skip this page.

## Check updates within the 0.36 line

| If your update crosses… | What to check |
| --- | --- |
| [0.36.4](https://github.com/0xMiden/miden-vm/releases/tag/v0.36.4) | `PartialSmt::add_path` requires a logical depth of 64. A shorter path returns `MerkleError::InvalidPathLength(64)`. Include implicit empty siblings when checking depth. Failed insertions now leave both `PartialSmt` and `PartialMerkleTree` unchanged. |
| [0.36.5](https://github.com/0xMiden/miden-vm/releases/tag/v0.36.5) | If you collect execution or proving timings at `INFO`, enable `TRACE` for the relevant targets, `miden::vm::execute`, `miden::vm::trace` or `miden::vm::prove`. |
| [0.36.6](https://github.com/0xMiden/miden-vm/releases/tag/v0.36.6) and [0.36.7](https://github.com/0xMiden/miden-vm/releases/tag/v0.36.7) | Source path trimming now removes absolute checkout paths from packages. The embedded core library picks up the fix in 0.36.7. If you compare package bytes in CI, rebuild from two directories and check any changed checksums against the [script roots you ship](./10-rust-sdk-compiler.md). |
