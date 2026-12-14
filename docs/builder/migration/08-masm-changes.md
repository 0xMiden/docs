---
sidebar_position: 8
title: "MASM Changes"
description: "Use package visibility for cross-module helpers and update tools that inspect MASM declarations."
---

# MASM changes

## Update dynamic dependencies

If you build MASM from source, check `miden-project.toml`. The [standard components in protocol v0.18.0](https://github.com/0xMiden/protocol/blob/v0.18.0/crates/miden-standards/asm/components/miden-project.toml) use the following versions. Update only the dependencies you already link.

```toml title="miden-project.toml"
[workspace.dependencies]
miden-core      = { linkage = "dynamic", version = "0.36" }
miden-protocol  = { linkage = "dynamic", version = "0.17.2" }
miden-standards = { linkage = "dynamic", version = "0.17.2" }
```

For a standalone package, use `[dependencies]`. The `0.17.2` entries are MASM package versions. Their Rust crates use `0.18.0`. Reassemble against the libraries your host loads and run a representative transaction. If you ship an existing `.masp`, [test it before rebuilding](./10-rust-sdk-compiler.md#verify-existing-v017-packages).

## Check procedure visibility

Existing `pub proc` entry points stay public. VM v0.36 adds `pub(package)` for helpers shared across modules in one package. Only narrow a procedure's visibility after checking whether another package imports it.

```masm
namespace example

pub(package) proc add_one
    add.1
end

pub proc increment
    exec.add_one
end
```

Here a consumer can import `increment`. Code in the same package can also refer to `add_one`. Use a plain `proc` for helpers that only need module-local access.

## Update tools that enumerate public APIs

A v0.17 AST visitor may match only public and private visibility. Handle `Visibility::Internal` for `pub(package)`. If your tool generates a list of exports, replace the `is_public()` filter with `is_exported()`.

| Declaration | Visibility | `is_public()` | `is_exported()` |
| --- | --- | --- | --- |
| `proc` | `Private` | `false` | `false` |
| `pub(package) proc` | `Internal` | `true` | `false` |
| `pub proc` | `Public` | `true` | `true` |

[`is_public()`](https://github.com/0xMiden/miden-vm/blob/v0.36.1/crates/assembly-syntax/src/ast/visibility.rs) checks visibility outside the defining module. The assembler also allows re-exporting a private item that is visible at the re-export site. Check the visibility of the exported alias when deciding what a downstream package can call.

Compile the package and inspect its export list. For the example above, `increment` is the only exported procedure. Debugger integrations that recover inlined call sites should also read the [VM and assembler changes](./09-vm-assembler.md). [VM v0.36.0 release](https://github.com/0xMiden/miden-vm/releases/tag/v0.36.0)
