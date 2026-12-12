---
sidebar_position: 9
title: "VM & Assembler Changes"
description: "Distinguish package format 7 from debug format 4 and migrate tooling that reads or strips debug sections."
---

# VM & assembler changes

## Check which part of a package you read

Both v0.17 and v0.18 use `.masp` **package format 7.0.0**. Inside the package, VM v0.35 used debug-info version 3 and VM v0.36 writes version 4. The outer package can deserialize successfully even when a tool that decodes its debug section fails. [Package envelope](https://github.com/0xMiden/miden-vm/blob/v0.36.1/crates/mast-package/src/package/serialization/mod.rs) · [Debug section decoder](https://github.com/0xMiden/miden-vm/blob/v0.36.1/crates/mast-package/src/debug_info/serialization.rs)

| What consumes the artifact? | How to verify it |
| --- | --- |
| An app that loads an account component or note script | Load the actual package with the v0.18 SDK, check the script root or account interface, then execute a representative transaction with its dependencies. |
| A debugger, source mapper or package inspector | Reassemble the package with VM v0.36 debug information and read the section with a v0.36 decoder. |
| A tool that creates or strips debug sections | Handle errors from checked encoding and stripping before writing the output. |

An old debug section read by the new decoder reports `unsupported debug_info version: 3, expected 4`. Version 4 stores inline-call frames as operation ranges. If your tool previously iterated over a row for every operation, use the range information when resolving a call site. [VM v0.36.0 release](https://github.com/0xMiden/miden-vm/releases/tag/v0.36.0)

## Handle encoding and stripping errors

Use `PackageDebugInfo::to_bytes_with_standard_limits` if you emit debug metadata. Oversized payloads, string tables or type tables now return a checked error. `Package::strip_debug_info` strips an embedded kernel one level deep. If a kernel embeds another kernel, handle `PackageStripError::NestedEmbeddedKernel`. [Checked encoder](https://github.com/0xMiden/miden-vm/blob/v0.36.1/crates/mast-package/src/debug_info/serialization.rs) · [Stripping errors](https://github.com/0xMiden/miden-vm/blob/v0.36.1/crates/mast-package/src/package/error.rs)

## Update scripts that read or write VM artifacts

From VM v0.36.2, the bounded readers accept regular files and symlinks to regular files. A pipeline that passed a FIFO or process substitution as a file argument should write a temporary regular file instead. The limits are 512 MiB for packages, 64 MiB for input JSON and 64 KiB for output JSON read by the CLI.

The CLI now writes proofs and output JSON to temporary files and replaces their destinations. A destination symlink gets replaced by a regular file. If your pipeline must update the target of a symlink, pass the target path directly. Check the new file's permissions because replacement uses normal file creation permissions. [VM v0.36.2 release](https://github.com/0xMiden/miden-vm/releases/tag/v0.36.2)
