---
sidebar_position: 10
title: "Rust Contract SDK & Compiler"
description: "Choose the Rust guest toolchain independently of the v0.18 host and verify existing compiled packages."
---

# Rust contracts and the compiler

Update `miden-client` to v0.18 in the application that submits transactions. The `miden` crate in an account or note project targets the guest VM and follows a different release schedule.

## Check the compiler that produced your package

The published `cargo-miden` and `midenc` v0.11.0 release uses the `miden` guest SDK v0.15.0, VM v0.35 and protocol v0.17. The compiler's move to VM v0.36 and protocol v0.18 landed separately in compiler PR #1497. The numbered `midenup` v0.18.0 channel supplies host tools and omits `midenc` and `cargo-miden`. For a reproducible build, record the compiler revision, guest crate versions and Cargo lockfile alongside the package. [Published compiler toolchain](https://github.com/0xMiden/compiler/releases/tag/v0.11.0) · [Compiler update for protocol v0.18](https://github.com/0xMiden/compiler/pull/1497) · [midenup manifest](https://0xmiden.github.io/midenup/v3/manifest.json)

## Verify existing v0.17 packages

1. Keep the original `.masp` files and their recorded procedure or note script roots. Both VM lines use package format 7.
2. Load the **actual package** with the v0.18 consumer. The Web SDK example below checks a note script. For an account component, construct it using the storage slots that its interface requires.
3. Exercise the note or component in a transaction on a matching v0.18 stack. Package decoding alone does not exercise host procedures, linked libraries or storage assumptions.
4. If you need source-level debugging, rebuild the debug section with the VM v0.36 toolchain. See [VM and assembler changes](./09-vm-assembler.md).

```ts
import { NoteScript, Package } from "@miden-sdk/miden-sdk";

// bytes is the Uint8Array containing your note package.
const script = NoteScript.fromPackage(Package.deserialize(bytes));
const root = script.root().toHex();
```

## Example from the v0.17 frontend template

The v0.18.2 Web SDK can deserialize the template's `counter-account.masp` as a library and load `increment-note.masp` as a note script. The same two files also executed together on a protocol v0.18 MockChain. Consuming the increment note and committing the next block changed the counter from 0 to 1. [Versioned frontend template packages](https://github.com/0xMiden/frontend-template/tree/28e24f20eea1c68edd3da5ffaee79ff59f4914f9/public/packages)

To reproduce the result, use the [project template](https://github.com/0xMiden/project-template/tree/e941949b1cb244f1557ace1c58dca0dc7a898da8) and [frontend template](https://github.com/0xMiden/frontend-template/tree/28e24f20eea1c68edd3da5ffaee79ff59f4914f9) at the linked revisions in sibling directories named `project-template` and `frontend-template`.

In `project-template/integration/Cargo.toml`, update these five entries in `[dependencies]`. Keep the other dependencies.

```toml
miden-client = { version = "=0.18.2", features = ["tonic"] }
miden-client-sqlite-store = "=0.18.2"
miden-standards = { version = "=0.18.0", features = ["testing"] }
miden-testing = "=0.18.0"
miden-mast-package = { version = "=0.36.2", default-features = false }
```

In [`integration/tests/counter_test.rs`](https://github.com/0xMiden/project-template/blob/e941949b1cb244f1557ace1c58dca0dc7a898da8/integration/tests/counter_test.rs), remove `build_project_in_dir` from the imports. Replace the two calls under `// Build contracts` with these reads. Cargo runs the test from the `integration` directory.

```rust
use miden_client::Deserializable;
use miden_mast_package::Package;

let dir = Path::new("../../frontend-template/public/packages");
let contract_package = Package::read_from_bytes(&std::fs::read(dir.join("counter-account.masp"))?)?;
let note_package = Package::read_from_bytes(&std::fs::read(dir.join("increment-note.masp"))?)?;
```

Keep the initial storage, note construction and final assertion. Run the test from `project-template` with Rust 1.99.1 installed.

```sh
cargo +1.99.1 test -p integration --test counter_test
```

Expect `test counter_test ... ok`. This checks that these two compiled packages work together. To check a source rebuild, build with your chosen guest toolchain and rerun the test against the new files.
