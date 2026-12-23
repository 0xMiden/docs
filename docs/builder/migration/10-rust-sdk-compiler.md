---
sidebar_position: 10
title: "Rust Contract SDK & Compiler"
description: "Upgrade Rust integration tests separately from the guest SDK and check the compiled packages your application loads."
---

# Rust contracts and the compiler

## Update the host project

In the crate that runs integration tests, update [the client and protocol dependencies](./index.md#quick-upgrade). If the test uses `miden-testing` or `miden-standards` directly, move those crates to 0.19.0 as well. Preserve any `testing` features the test enables.

Keep the contract's `miden` dependency and compiler pins separate. The published [`cargo-miden` and `midenc` v0.11.0](https://github.com/0xMiden/compiler/blob/v0.11.0/Cargo.toml) use the [`miden` guest SDK v0.15.0](https://github.com/0xMiden/compiler/releases/tag/sdk/v0.15.0), VM 0.35.0 and protocol 0.17.0. If you use that release, keep its [guest toolchain](https://github.com/0xMiden/compiler/blob/v0.11.0/rust-toolchain.toml) (`nightly-2026-09-01`) separate from the Rust 1.100.1 toolchain used to build the client.

If you use midenup, keep channel `0.17.0` in the contract's `miden-toolchain.toml` for this compiler. It supplies both `cargo-miden` and `midenc`. [Channels 0.18.0 and 0.19.0](https://0xmiden.github.io/midenup/v3/manifest.json) omit them.

## Check the package your application loads

The validator quorum change affects block verification. It does not require rebuilding a contract. If you updated the compiler or linked libraries at the same time, check the original package before replacing it.

For a note, compare the script root with the one recorded by your application. Pass the bytes of the actual `.masp` file.

```ts
import { NoteScript, Package } from "@miden-sdk/miden-sdk";

function noteRoot(bytes: Uint8Array) {
  return NoteScript.fromPackage(Package.deserialize(bytes)).root().toHex();
}
```

Run the existing integration test on a v0.19 mock chain with the shipped account and note packages. Check the resulting account storage or vault balance. If you rebuilt the packages, repeat the test with the new files. A successful decode alone cannot tell you whether the host supplies all the [linked libraries](./08-masm-changes.md#update-dynamic-dependencies).

For the [counter example in the v0.18 guide](versioned_docs/version-0.18/builder/migration/10-rust-sdk-compiler.md#example-from-the-v017-frontend-template), keep the original [`counter-account.masp` and `increment-note.masp`](https://github.com/0xMiden/frontend-template/tree/28e24f20eea1c68edd3da5ffaee79ff59f4914f9/public/packages). With that note, `noteRoot` returns `0x3c67bcabd11a734d40d036ca330e51cecb446dc2beaa1fe36fe94ca399aa58c3` in Web SDK v0.18.2, v0.19.0 and v0.19.1.

Use the v0.19 host dependencies above. In the [counter test](https://github.com/0xMiden/project-template/blob/e941949b1cb244f1557ace1c58dca0dc7a898da8/integration/tests/counter_test.rs), load those packages in place of the two build calls. After consuming the note and committing the next block on a v0.19 `MockChain`, the counter should still change from 0 to 1.
