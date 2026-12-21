---
sidebar_position: 8
title: "MASM Changes"
description: "Keep dynamic MASM dependencies compatible with the host and handle structured browser compilation errors."
---

# MASM changes

## Update dynamic dependencies

If your release scripts copy Rust crate versions into `miden-project.toml`, exclude the MASM packages. A v0.18 project using the following versions can keep them. The [standard components in protocol v0.19.0](https://github.com/0xMiden/protocol/blob/v0.19.0/crates/miden-standards/asm/components/miden-project.toml) still link these versions.

```toml title="miden-project.toml"
[workspace.dependencies]
miden-core      = { linkage = "dynamic", version = "0.36" }
miden-protocol  = { linkage = "dynamic", version = "0.17.2" }
miden-standards = { linkage = "dynamic", version = "0.17.2" }
```

For a standalone package, use `[dependencies]`. Keep only the libraries you use. If your build also updates VM crates, check [VM patch versions](./09-vm-assembler.md).

## Reuse storage slots

If you recreate `StorageSlot` objects for each build, you can now pass the same slots to [`client.compile.component({ code, slots })` or `useCompile().component`](https://github.com/0xMiden/web-sdk/releases/tag/v0.19.1) in the browser. The low-level `AccountComponent.compile` and `AccountComponent.fromPackage` methods still take ownership of the slots.

## Handle a failed library build in the browser

If you catch a string thrown by `buildLibrary`, update the handler. A failed library build now throws a JavaScript `Error` with code `MASM_COMPILE_FAILED`. This also applies to an inline `{ namespace, code }` library. Rethrow unrelated errors when you display the compiler diagnostic.

```ts title="Inside a catch (error) block"
if (
  !(error instanceof Error) ||
  !("code" in error) ||
  error.code !== "MASM_COMPILE_FAILED"
) {
  throw error;
}
console.error(error.message);
```

Other browser validation failures, such as an invalid `Felt`, also throw an [Error](https://github.com/0xMiden/web-sdk/releases/tag/v0.19.0). Use `error.message` for the text and check the code before treating it as a compilation failure.
