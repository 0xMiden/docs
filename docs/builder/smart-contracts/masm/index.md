---
title: "MASM Smart Contracts"
description: "Author Miden smart contracts directly in Miden Assembly (MASM) — the supported path for mainnet production."
sidebar_position: 0
---

# MASM Smart Contracts

import DocCardList from "@theme/DocCardList";

Use **Miden Assembly (MASM)** to write the procedures and scripts that run in Miden VM. Start with [your first MASM project](./first-project.md) to run a standalone program, then add an account component and a note script.

For [dynamic dependencies](../../migration/08-masm-changes.md#update-dynamic-dependencies) in `miden-project.toml`, use MASM package versions `0.36` for `miden-core` and `0.17.2` for `miden-protocol` and `miden-standards`. Use `pub proc` for exported entry points and `pub(package) proc` for helpers shared within a package.

## MASM and the Rust host {#when-to-use-masm-vs-the-rust-sdk}

MASM instructions operate on the VM stack. An account procedure can read and write storage, and a note script can call that procedure when the account consumes the note. The [Rust host](../rust/) assembles the code, constructs the account and note, and runs the transaction.

For standard wallet operations, payments and faucet policies, start with the modules in [Miden Standards](../standards/).

## Where the language reference lives

Look up instructions, stack effects and control flow in the [Miden Assembly reference](../../../reference/miden-vm/user_docs/assembly/index.md).

## Guides

Follow the guides below to build, test, and debug MASM contracts. The examples use Rust host harnesses to assemble and execute MASM, with the execution boundaries stated in each guide.

<DocCardList />

For Rust client orchestration and network submission of a MASM account, see [Deploying a Counter Contract](../../tutorials/recipes/rust/counter_contract_tutorial.md). The [Miden Bank tutorial](../../tutorials/miden-bank/) shows how four MASM contracts work together, with Rust handling assembly and testing.

## See also

- [Miden Standards](../standards/) — reusable account components, standard notes, faucet policies, callable from MASM.
- [Smart Contracts → Overview](../overview) — execution model and lifecycle.
- [Passing arguments across a call](../../tutorials/helpers/pitfalls.md#exported-procedure-argument-limit-4-words) explains why `call` must return with 16 stack elements and how to return a value.
- [Tools → Playground](../../tools/playground) — interactive browser-based MASM environment for quick experiments.

## Common Pitfalls

### Procedure Hash Byte Order in `call.0xHEX`

The MASP inspector displays procedure hashes in big-endian order per 8-byte chunk,
but `call.0x<HEX>` requires little-endian order per chunk. Using the hash directly
from the inspector will silently invoke a wrong or non-existent procedure, with no
helpful error message.

Convert the hash before use:

```python
masp = "1f92867d5acabdfdece9a4eb6d0c2ae19359c1a7ae1fa54e1fc16cc6ab2d94c0"
chunks = [masp[i:i+16] for i in range(0, 64, 16)]
call_hex = "".join(bytes.fromhex(c)[::-1].hex() for c in chunks)
# Result: fdbdca5a7d86921fe12a0c6deba4e9ec4ea51faea7c15993c0942dabc66cc11f
# Use: call.0xfdbdca5a7d86921fe12a0c6deba4e9ec4ea51faea7c15993c0942dabc66cc11f
```

---

### Calling Procedures That Return Values (`call` vs `exec`)

Using `call.0x<PROC_HASH>` to invoke a procedure that returns a `Felt` triggers
`InvalidStackDepthOnReturn { depth: 17 }`. The component-model wrapper pushes the
return value after `truncate_stack`, leaving the stack one element too deep.

**Workaround:** Use `exec.0x<PROC_HASH>` instead, or redesign the procedure as void
(no return value).
