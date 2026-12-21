---
title: Setup
sidebar_position: 2
---

# Setting up the Web SDK

## Install

Add `@miden-sdk/miden-sdk` to your project.

```bash
npm install @miden-sdk/miden-sdk@0.19.1
# or
yarn add @miden-sdk/miden-sdk@0.19.1
# or
pnpm add @miden-sdk/miden-sdk@0.19.1
```

For Vite 5 through 8, install and configure the [Miden plugin](../../../get-started/setup/installation.md#typescript-project) to load the WebAssembly and worker files.

The SDK targets modern browsers (Chrome, Firefox, Safari, Edge). The browser build uses WebAssembly and a Web Worker when available. Under Node 20+, the package automatically selects its native N-API binding with SQLite-backed storage.

## Create a client

Every operation goes through a `MidenClient` instance. The examples use the [local node](../local-node-testing.md). Check [network compatibility](../../network.md#network-availability) before choosing a hosted endpoint.

| Factory | Use for |
| --- | --- |
| `MidenClient.createMainnet()` | Miden mainnet — RPC, prover, and note transport preconfigured |
| `MidenClient.createTestnet()` | Miden testnet — RPC, prover, and note transport preconfigured |
| `MidenClient.createDevnet()` | Miden devnet — same shape, devnet endpoints |
| `MidenClient.createMock()` | Deterministic local mock chain for tests — no network |
| `MidenClient.create({ ... })` | Custom endpoints (localhost, self-hosted node, or any shorthand) |

```typescript
import { MidenClient } from "@miden-sdk/miden-sdk";

// Local Docker Compose node (gRPC-Web)
const client = await MidenClient.create({ rpcUrl: "http://rpc.localhost", storeName: "my-app-local", autoSync: true });

// Native RPC (Node.js) — "localhost" / "local" resolves to http://localhost:57291
const local = await MidenClient.create({ rpcUrl: "localhost" });

// Any custom URL
const custom = await MidenClient.create({
  rpcUrl: "https://my-node.example.com",
  storeName: "my-app-custom",
});

// Mock chain (see the Testing guide)
const mock = await MidenClient.createMock();
```

All factories are async because they initialize the platform runtime and client storage before the client is usable.

## `ClientOptions` reference

`createMainnet()`, `createTestnet()`, `createDevnet()`, and `create()` accept the same `ClientOptions` shape. The differences are in what each factory pre-fills before the options are applied. `createMock()` accepts a separate `MockOptions` shape for configuring its local mock chain.

### Field reference

| Option | Type | Description |
| --- | --- | --- |
| `rpcUrl` | `"testnet" \| "mainnet" \| "devnet" \| "localhost" \| "local" \| string` | Node RPC endpoint. Shorthands expand to the hosted Miden endpoints; any other string is treated as a raw URL. |
| `noteTransportUrl` | `"testnet" \| "mainnet" \| "devnet" \| string` | Required for `sendPrivate` / `fetchPrivate`. For [local delivery](../local-node-testing.md#private-note-delivery), use `http://ntl.localhost` in the browser. |
| `proverUrl` | `"local" \| "mainnet" \| "devnet" \| "testnet" \| string` | Default prover for transactions. `"local"` runs in the current environment; remote shorthands and URLs route to a remote / delegated prover. |
| `feeFaucetId` | `string` | Optional fee faucet ID (hex or bech32) before the first sync. After syncing, the client reads it from the chain's protocol configuration. |
| `autoSync` | `boolean` | When `true`, the client runs one sync pass before the promise resolves. |
| `seed` | `string \| Uint8Array` | Seed for deterministic RNG. Strings are hashed to 32 bytes via SHA-256. |
| `storeName` | `string` | Store isolation key (IndexedDB database name in browsers). Use a separate name per chain. |
| `keystore` | `{ getKey, insertKey, sign }` | Browser-only external keystore callbacks. Leave unset to use the built-in keystore; Node uses its filesystem keystore. |
| `callbackTimeoutMs` | `number` | Worker timeout for external keystore callbacks. By default `sign` waits indefinitely and `getKey` and `insertKey` wait 30 seconds. A positive value bounds all three. Set `0` to disable timeouts. |
| `useWorker` | `boolean` | Browser-only. Defaults to `true`; set it to `false` for callback provers or single-WebView native shells. |

### Factory defaults

Any option not passed falls back to the factory default, then to an SDK default.

| Factory | `rpcUrl` | `proverUrl` | `noteTransportUrl` | `autoSync` |
| --- | --- | --- | --- | --- |
| `createMainnet(opts?)` | `"mainnet"` | `"mainnet"` | `"mainnet"` | `true` |
| `createTestnet(opts?)` | `"testnet"` | `"testnet"` | `"testnet"` | `true` |
| `createDevnet(opts?)` | `"devnet"` | `"devnet"` | `"devnet"` | `true` |
| `create(opts?)` **with** `rpcUrl` | your value | `"local"` | _none_ | `false` |
| `create(opts?)` **without** `rpcUrl` | _delegates to `createTestnet(opts)`_ | ← | ← | ← |

`create()` without an `rpcUrl` is not a separate "custom" client — it forwards its options to `createTestnet()`. If you want a localhost client with local proving and no autosync, pass `rpcUrl: "localhost"` explicitly.

### Keeping two isolated clients in the same origin

```typescript
const a = await MidenClient.create({ rpcUrl: "http://rpc.localhost", storeName: "wallet-a" });
const b = await MidenClient.create({ rpcUrl: "http://rpc.localhost", storeName: "wallet-b" });
```

Each name selects a separate IndexedDB database. Reopen a wallet on the same origin with its original store name. If you used the default, leave `storeName` unset. [Back up the store](./sync.md#store-backup-and-restore) before upgrading.

## Keystores and authentication

The built-in keystore handles signing for the common flows: `client.accounts.create()` generates a Falcon key, persists it, and the client uses it automatically during `client.transactions.*` calls.

When you need explicit control — for example when creating a contract account with a pre-derived seed, or wiring an external signer — build an `AuthSecretKey` directly:

```typescript
import { AuthSecretKey } from "@miden-sdk/miden-sdk";

// Falcon key (the default auth scheme for regular wallets)
const seed = crypto.getRandomValues(new Uint8Array(32));
const auth = AuthSecretKey.rpoFalconWithRNG(seed);
```

Passing `auth` to `client.accounts.create()` stores it in the configured keystore for later signing.

See [Accounts](./accounts.md) for full examples covering wallets, contracts, and faucets. For advanced browser setups — external signers, hardware wallets — the `keystore` option on `ClientOptions` wires the SDK to your own `sign`/`getKey`/`insertKey` callbacks.

## Remote provers and per-transaction overrides

Local proving in the browser is CPU-intensive for larger transactions. Override globally via `ClientOptions.proverUrl`, or per transaction via the `prover` field:

```typescript
// Globally: every transaction uses the remote prover by default
const client = await MidenClient.create({
  rpcUrl: "http://rpc.localhost",
  proverUrl: "https://prover.example.com",
});

// Per-transaction: pass a TransactionProver instance
await client.transactions.send({
  account: wallet,
  to: recipient,
  token: faucet,
  amount: 100n,
  prover: customProver,
});
```

See [Transactions](./transactions.md) for the full lifecycle.

## Minimal example

```typescript
import { MidenClient } from "@miden-sdk/miden-sdk";

async function demo() {
  const client = await MidenClient.create({ rpcUrl: "http://rpc.localhost", autoSync: true });

  const wallet = await client.accounts.create();
  console.log("Wallet:", wallet.id().toString());

  client.terminate();
}

demo().catch(console.error);
```

For a testable, offline-friendly version of this pattern, see [Testing](./testing.md).
