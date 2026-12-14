---
sidebar_position: 6
title: "Transaction Changes"
description: "Pass auth arguments as felts, move the executing account onto each batch item, and rebuild saved foreign account requests."
---

# Transaction changes

## Pass the auth preimage to the Web SDK

If you pass custom auth arguments, keep the original values. In v0.17 you computed their commitment yourself, then added the preimage to the advice map. Here `args` is a `FeltArray` and `commitment` is the corresponding `Word`.

```ts title="v0.17"
import { AdviceMap, TransactionRequestBuilder } from "@miden-sdk/miden-sdk";

const advice = new AdviceMap();
advice.insert(commitment, args);
const request = new TransactionRequestBuilder()
  .withAuthArg(commitment)
  .extendAdviceMap(advice)
  .build();
```

In v0.18, `withAuthArgs` computes the Poseidon2 commitment and stores the preimage under it. Keep any unrelated advice entries your script needs.

```ts title="v0.18"
import { Felt, FeltArray, TransactionRequestBuilder } from "@miden-sdk/miden-sdk";

// Example of one complete word. Use the layout defined by your auth component.
const args = new FeltArray([1n, 2n, 3n, 4n].map(value => new Felt(value)));
const request = new TransactionRequestBuilder().withAuthArgs(args).build();
```

Pass a non-empty multiple of four felts. Passing the four felts of a commitment hashes them a second time.

For standard accounts that need fee conversion, start with `await client.feeAwareTransactionRequestBuilder(account)`. Calling `withAuthArgs` clears the builder's fee-conversion salt and `withFeeConversionSalt` clears its auth arguments. For a multisig, supply `feeConversionSalt` to the client helper so it can prepare the proposal with the right arguments. [Web SDK auth change](https://github.com/0xMiden/web-sdk/pull/522)

With an external keystore in a browser Web Worker, [`sign` now waits indefinitely](https://github.com/0xMiden/web-sdk/releases/tag/v0.18.0) by default. To keep the previous 30-second limit, set `callbackTimeoutMs: 30_000` in the options for `MidenClient.create` or the React `MidenProvider` config. This limit applies to `sign`, `getKey` and `insertKey`.

## Give each batch item an executing account

The v0.17 call below executes both requests on Alice's account. Preserve that behavior by putting Alice on **both** items.

```ts title="v0.17"
await client.transactions.submitBatch(alice, [first, second]);
```

```ts title="v0.18"
await client.transactions.submitBatch([
  { account: alice, request: first },
  { account: alice, request: second },
]);
```

For `client.transactions.batch`, move the top-level `account` into each operation. Use a second tracked account only when you intend to change who executes an operation. For example, Bob can consume a note Alice creates earlier in the batch.

```ts title="v0.18 with two accounts"
await client.transactions.batch({
  operations: [
    { kind: "custom", account: alice, request: first },
    { kind: "custom", account: bob, request: second },
  ],
});
```

The low-level WASM call is `submitNewTransactionBatch(items)` with each item constructed as `new BatchItem(accountId, request)`. In React, use `useBatch().batch({ items })` for prebuilt requests.

## Confirm the batch before acting on it

The returned block number is the chain tip at submission. In [Web SDK v0.18.2](https://github.com/0xMiden/web-sdk/blob/v0.18.2/crates/web-client/js/resources/transactions.js), pass `{ waitForConfirmation: true }` as the second argument to `submitBatch` to wait for every transaction to commit. On [v0.18.0](https://github.com/0xMiden/web-sdk/releases/tag/v0.18.0), the confirmation poll can time out even after commitment.

If a batch call fails, [check the outcome](https://github.com/0xMiden/web-sdk/blob/v0.18.2/docs/external/src/web-client/library/transactions.md#waitforconfirmation-semantics) before retrying.

- **Confirmation timed out.** Sync and check the transactions with `client.transactions.list()`.
- **`ApplyTransactionAfterSubmitFailed`.** The node accepted the batch, but the local update failed. Sync without resubmitting.
- **`BATCH_SUBMISSION_OUTCOME_UNKNOWN`.** The node may have accepted the batch. Keep `error.transactionIds` to check for commitment. Calling `submitBatch` again generates different transaction IDs. To retry the original proof in v0.18.2, use the handle from the error as shown below. If the retry reports a conflict, look up the original IDs on the node.

```js title="Inside the catch block for submitBatch"
if (error?.code !== "BATCH_SUBMISSION_OUTCOME_UNKNOWN") throw error;

// A Web Worker returns a submission ID. Node.js and the main thread return the submission.
const submission = error.submission ?? { submissionId: error.submissionId };
await client.transactions.retryProvenBatch(submission);
```

[Batches prove locally](https://github.com/0xMiden/web-sdk/releases/tag/v0.18.0) even if you configured a remote prover for single transactions. Other calls on the same client queue behind the batch. On a mock chain, call `proveBlock()` after a batch before the next submission.

## Rebuild persisted requests when they contain public foreign accounts

A v0.17 serialized `ForeignAccount::Public` encodes storage requirements. The v0.18 client encodes an `AccountFetch` with storage **and** vault policies. If you queue requests across app restarts, reconstruct these requests from their application inputs before resubmitting.

Update Rust matches on `TransactionRequestError`. The variants `ForeignAccountDataMissing`, `MerkleError` and `StorageMapError` were removed. Missing RPC details now surface as `RpcError::ExpectedDataMissing` and invalid responses as `RpcError::InvalidResponse`. [Account changes](./03-account-changes.md) · [Rust client v0.18.0 release](https://github.com/0xMiden/rust-sdk/releases/tag/v0.18.0)

## Retry a discarded transaction

Starting in [Rust client v0.18.2](https://github.com/0xMiden/rust-sdk/releases/tag/v0.18.2), sync releases the inputs of a discarded local transaction. An authenticated note returns to `Committed` and an unauthenticated note to `Expected`. A note consumed on chain stays consumed. Check the synced state before rebuilding the transaction.
