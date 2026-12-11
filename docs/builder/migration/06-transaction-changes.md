---
sidebar_position: 6
title: "Transaction Changes"
description: "Pass auth arguments as felts, move the executing account onto each batch item, and rebuild saved foreign account requests."
---

# Transaction changes

## Pass the auth preimage to the Web SDK

V0.17 took a commitment in `withAuthArg(commitment)` and required the caller to add its preimage with `extendAdviceMap`. V0.18 replaces that pair with `withAuthArgs(felts)`. Pass the values your auth procedure expects. The builder computes their Poseidon2 commitment and writes the values into its advice map under that key.

```ts title="v0.18"
import { Felt, FeltArray, TransactionRequestBuilder } from "@miden-sdk/miden-sdk";

// Example of one complete word. Use the layout defined by your auth component.
const args = new FeltArray([1n, 2n, 3n, 4n].map(value => new Felt(value)));
const request = new TransactionRequestBuilder().withAuthArgs(args).build();
```

The preimage must be a non-empty multiple of four felts. Passing the four felts of an already computed commitment hashes them a second time. For a standard account that uses the client's fee-conversion machinery, leave auth arguments to the client. `withAuthArgs` replaces any fee-conversion salt already set on the builder. [Web SDK auth change](https://github.com/0xMiden/web-sdk/pull/522)

## Give each batch item an executing account

If every item belongs to the same account, repeat that account on each item. A later item can also execute on a second tracked local account and consume a note created earlier in the batch.

```ts title="v0.17"
await client.transactions.submitBatch(alice, [first, second]);
```

```ts title="v0.18"
await client.transactions.submitBatch([
  { account: alice, request: first },
  { account: bob, request: second },
]);
```

For `client.transactions.batch({ operations })`, move the top-level `account` into each operation. For example, one prebuilt operation is `{ kind: "custom", account: alice, request: first }`. The low-level WASM API takes `submitNewTransactionBatch(items)` with each item constructed as `new BatchItem(accountId, request)`. React exposes `useBatch().batch({ items })` for prebuilt requests. The returned `blockNumber` is the chain tip at submission. Sync to find the block that actually committed the transactions.

**Batches prove locally**, including when a remote prover is configured for single transactions. A browser using a Web Worker can keep rendering, but other calls on the same client queue behind the batch. On a mock chain, call `proveBlock()` after a batch before the next submission. [Web SDK v0.18.0 batching changes](https://github.com/0xMiden/web-sdk/releases/tag/v0.18.0)

## Rebuild persisted requests when they contain public foreign accounts

A v0.17 serialized `ForeignAccount::Public` encodes storage requirements. V0.18 encodes an `AccountFetch` with storage **and** vault policies. If you queue requests across app restarts, reconstruct these requests from their application inputs before resubmitting. For custom Rust error handling, remove matches on `TransactionRequestError::ForeignAccountDataMissing`, `MerkleError` and `StorageMapError`. Missing RPC details now surface as `RpcError::ExpectedDataMissing` and invalid responses as `RpcError::InvalidResponse`. [Account changes](./03-account-changes.md) · [Rust client v0.18.0 release](https://github.com/0xMiden/rust-sdk/releases/tag/v0.18.0)
