---
sidebar_position: 8
title: "MASM Changes"
description: "Use package visibility for cross-module helpers and update tools that inspect MASM declarations."
---

# MASM changes

VM v0.36 adds `pub(package)` for declarations and re-exports. A helper can now be used by other modules in the same package without becoming a public package export. Existing `pub proc` entry points remain public. Only narrow the visibility of a procedure after checking whether another package imports it.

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

A v0.17 AST visitor may match only public and private visibility. Handle the new `Visibility::Internal` variant when generating documentation, collecting exports or checking external imports. The assembler also allows re-exporting a private item that is visible at the re-export site. Check the visibility of the exported alias when deciding what a downstream package can call.

Compile the package and inspect its export list. For the example above, `increment` is the only exported procedure. Debugger integrations that recover inlined call sites should also read the [VM and assembler changes](./09-vm-assembler.md). [VM v0.36.0 release](https://github.com/0xMiden/miden-vm/releases/tag/v0.36.0)
