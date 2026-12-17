---
sidebar_position: 3
title: "Account Changes"
description: "Set the address network for custom RPC URLs, handle missing keys and reuse account arguments."
---

# Account changes

## Set the address network for a custom RPC

A React app using an RPC URL without a recognizable network name used to display the hex account ID. It now formats a Mainnet address (`mm1…`). If your proxy serves Testnet, set `network` in the config you pass to `MidenProvider`.

```ts
import type { MidenConfig } from "@miden-sdk/react";

function testnetConfig(rpcUrl: string): MidenConfig {
  return { rpcUrl, network: "testnet" };
}
```

Check for a Testnet address starting with `mtst1`. An explicit `network` overrides [address prefix inference](https://github.com/0xMiden/web-sdk/blob/v0.19.1/packages/react-sdk/src/utils/network.ts). The client still connects to `rpcUrl`. Recognized Testnet, Devnet and localhost endpoints retain their previous prefixes.

If your app switches networks or changes private data permissions, check the props on `WalletProvider` before connecting. In v0.19.1, `useWallet().connect()` uses the current props. Previously it could use the network and permissions from when you selected the wallet.

## Handle a missing key

In v0.19.1, `client.keystore.get(commitment)` returns `null` for a missing key in both the browser and Node.js. Check the result and let storage errors propagate.

```ts
import type { MidenClient, Word } from "@miden-sdk/miden-sdk";

async function hasLocalKey(client: MidenClient, commitment: Word) {
  return (await client.keystore.get(commitment)) !== null;
}
```

In [v0.19.0](https://github.com/0xMiden/web-sdk/releases/tag/v0.19.0), the browser already returned `null`, but Node.js still threw `Auth not found for account`. In [v0.19.1](https://github.com/0xMiden/web-sdk/blob/v0.19.1/crates/web-client/js/resources/keystore.js), `client.keystore.getAccountId(commitment)` also returns `null` when no account matches. Replace strict checks for `undefined`.

## Reuse account arguments in the browser

If you reconstructed an `AccountId` before every call to `notes.listConsumable`, `notes.listAvailable`, `transactions.consumeAll` or `accounts.export`, you can now reuse it. Previously, passing a freed ID to `listConsumable` could return notes for every account. Check the results of repeated calls with two accounts in the store.

[`ForeignAccount.public`](https://github.com/0xMiden/web-sdk/releases/tag/v0.19.0) also borrows its `AccountStorageRequirements`. Repeated program executions can reuse the same `foreignAccounts` entries. In v0.19.1 you can also reuse a `Word` after passing it to `Signature.toPreparedSignature` or `AccountCode.hasProcedure`.
