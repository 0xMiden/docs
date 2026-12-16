---
sidebar_position: 5
title: "Assets, Vault & Faucet Changes"
description: "Track development funding when the faucet omits a transaction ID and verify which asset reached the account."
---

# Assets, vault & faucet changes

## Track the funding note

With Faucet v0.17 on Testnet and Devnet, `client.accounts.requestFundingNote(account)` can succeed without returning a mint transaction ID. The Web SDK now types `FundingNote.transactionId` as `string | null`. Save the note ID in either case. Only show a mint transaction link when the faucet supplied the ID.

```ts
import type { FundingNote } from "@miden-sdk/miden-sdk";

function fundingLabel(receipt: FundingNote) {
  return receipt.transactionId === null
    ? `Note ${receipt.noteId}`
    : `Mint transaction ${receipt.transactionId}`;
}
```

A receipt means the faucet accepted the request. The note may still be pending. If you already have a receipt, sync and look up its note before requesting funds again.

## Choose which assets to fetch

Calling `client.accounts.fundAccount(account)` starts a new request. Before consuming the payment note, v0.19.1 checks that it contains at least `receipt.amount` of the chain's fee asset. In v0.19.0, any positive amount passed this check.

On success, `transactionId` identifies the **consumption** transaction and `balance` is the fee asset balance after paying the fee.

If you check the vault yourself, request the chain's fee asset explicitly. In Rust, `VaultFetch::Assets` returns proofs for the requested IDs. A missing proof for an unrequested asset cannot establish a zero balance. [Funding implementation](https://github.com/0xMiden/web-sdk/blob/v0.19.1/crates/web-client/js/resources/accounts.js) · [Vault fetch policies](https://github.com/0xMiden/rust-sdk/blob/v0.19.1/crates/rust-client/src/rpc/domain/account.rs)
