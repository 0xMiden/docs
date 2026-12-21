---
sidebar_position: 6
title: "Transaction Changes"
description: "Track results from overlapping React calls, handle browser client queues and reconcile guarded multisig transactions."
---

# Transaction changes

## Keep the promise for each React call

If you start two mints, the first can still submit and sync after the second starts. Only the latest call updates the hook's displayed result, stage, error and loading state. Keep each call's promise if you need both transaction IDs.

| Hooks | When a call is already running |
| --- | --- |
| `useMint`, `useConsume`, `useSwap`, `useCreateNetworkNote`, `useBridge`, `useClaimAggLayerDeposit`, `useWithdrawUsdcx` and the PSWAP transaction hooks | Another call can start. It clears the previous result. |
| `useImportNote`, `useExportNote` and `useResendPrivateNotes` | Another call can start. From [v0.19.1](https://github.com/0xMiden/web-sdk/releases/tag/v0.19.1), only the latest call updates loading and error state. |
| `useSend`, `useMultiSend`, `useTransaction`, `useBatch` and `useExecuteProgram` | Wait for the first call to settle. These hooks still reject overlapping calls. |

Calling `reset()` clears the displayed state even if an earlier call finishes later. It does **not** cancel a submission. Before retrying, check the original promise or sync to see whether the transaction committed.

The latest-call rule also applies to `useCreateWallet`, `useCreateFaucet` and `useImportAccount`. In v0.19.1, resetting `usePreview` or `useChainAnchor` also keeps an earlier call from repopulating the cleared state.

## Avoid waiting on the client inside its own callback

If you use [`_withInnerWebClient`](https://github.com/0xMiden/web-sdk/blob/v0.19.1/crates/web-client/js/client.js), make calls through the callback's `inner` argument and await them one at a time. A call such as `await client.sync()` through the outer client now queues behind the callback. Waiting for that call inside the callback prevents either from finishing. Local reads use a separate handle.

## Handle Para transaction review

If you use `@miden-sdk/para` with `transactionReviewMode: "handoff"`, a signing request that needs review now raises `TransactionReviewRequired`. With the default browser worker, read `transactionReviewUrl` and `pendingTransactionId` from the caught transaction error. `client.lastAuthError()` returns `null` there. With `useWorker: false`, it returns the original rejection.

## Track a guarded multisig submitted by another party

If you track a transaction that Guardian submits, replace any manual updates to the local account and notes. In v0.19.1, inserting the summary applies those changes and returns the transaction ID.

| Client | Record the pending transaction | Discard it if abandoned |
| --- | --- | --- |
| [Rust](https://github.com/0xMiden/rust-sdk/blob/v0.19.1/crates/rust-client/src/transaction/mod.rs) | `client.insert_pending_transaction(&summary).await?` | `client.discard_pending_transaction(tx_id).await?` |
| [Web SDK](https://github.com/0xMiden/web-sdk/blob/v0.19.1/crates/web-client/js/resources/transactions.js) | `await client.transactions.insertPending(summary)` | `await client.transactions.discardPending(txId)` |

Only insert the summary you sent for execution, before it can be included in a block. The client cannot check its signatures. The guarded multisig account must still be at the state the summary used, and the summary must have an approval expiration.

Sync to reconcile the pending transaction. Discarding a pending transaction restores the local account and releases its input notes. It returns `false` when the transaction is no longer pending. Discarding local state cannot cancel a transaction on the network.
