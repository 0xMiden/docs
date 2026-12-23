---
title: Local node testing
description: "Run a local Miden node and point Rust, Web SDK, and React SDK clients at it for application testing."
sidebar_position: 2
---

# Local node testing

Use a local node when a test needs real node state: public accounts, block commits, transaction submission, network notes, or RPC error details. For unit tests and most CI, use the Web SDK mock client instead; it is faster and does not need a node.

## Supported paths

| Need | Use |
| --- | --- |
| Browser or app testing against a local network | The node repo Docker Compose stack |
| Rust client integration tests | `TEST_MIDEN_NETWORK=localhost` against a running local node |
| Private note delivery | [Enable the `note-transport` profile](#private-note-delivery) |
| Packaged local network | [Midenup node commands](../midenup.md#run-a-local-node), with Docker Compose v2.34.0 or newer |

Docker Compose is the supported default path for running the current local node stack. The rust-sdk repo also has a `make start-node` helper for its own integration tests, but that helper runs the test node directly with Cargo and is not the operator-facing Docker workflow.

## Prerequisites

- Docker Desktop on macOS, or Docker Engine with the Compose v2 plugin on Linux.
- Rust only if you run the Rust client integration tests or install the `miden-client` CLI locally.
- A browser that supports WebAssembly, Web Workers, and gRPC-web requests.

On Linux, make sure your user can run Docker commands without `sudo`, or prefix the Docker commands below with `sudo`.

## Start a local node

The local networks use the same host ports. If you started a node with [midenup](../midenup.md#run-a-local-node), stop it with `miden +testnet node down` before switching. Use the same channel you used to start it.

With Docker Compose 2.34.0 or newer, run the packaged node directly:

```bash
network=oci://ghcr.io/0xmiden/miden-local-network:v0.18.4
docker compose -p miden-local -f "$network" up -d
```

Use `docker compose -p miden-local -f "$network" ps` to check the containers. Replace `ps` with `logs -f` to follow output or `down` to stop the network and keep its data. To receive private notes, [enable Note Transport](#private-note-delivery) on this stack. Use a fresh client store for a new genesis.

### Build from source

To build it yourself, clone the compatible node release into a directory named `miden-node`. The account export command below assumes this Compose project name, which gives the genesis volume the name `miden-node_node-data`.

```bash
git clone --branch v0.18.4 --depth 1 https://github.com/0xMiden/node.git miden-node
cd miden-node

make local-network-build
make local-network-up
```

The stack starts the sequencer, three validators, transaction prover, network transaction builder, funding service, telemetry services, and network monitor. The RPC endpoint is:

```text
http://localhost:57291
```

Check the containers:

```bash
docker compose --profile telemetry --profile monitor ps
```

Follow node logs:

```bash
make local-network-logs
```

Stop the node without deleting chain data:

```bash
make local-network-down
```

Reset the chain to a fresh genesis:

```bash
make local-network-delete
make local-network-up
```

For the full node operator workflow, see the [local network development guide](../../../reference/node/local-network-development).

## Fund an account

Request a public USDCx note from the local funding service. Replace `<ACCOUNT_ID>` with the recipient's hex ID, including `0x`.

```bash
curl -fsS http://localhost:50401/request-funds \
  -H 'Content-Type: application/json' \
  -d '{"account_id":"<ACCOUNT_ID>","amount":1000000}'
```

The `note` field contains the serialized note in hex. The service queues the transaction before the note is onchain. Sync after it commits to discover the note.

## Export the genesis account

For the source build above, the local genesis process writes account files into the Compose volume. Copy the prefunded distributor account into the repo root to inspect an existing local account in a client:

```bash
docker run --rm \
  -v miden-node_node-data:/data:ro \
  -v "$PWD":/out \
  alpine:3.20 \
  cp /data/usdcx/distributor.genesis.mac /out/distributor.genesis.mac
```

Then use the [Testnet toolchain](../../get-started/setup/installation.md#install-miden-cli) to configure the client for localhost and import the account:

```bash
miden +testnet client init --local --network localhost
miden +testnet client import distributor.genesis.mac
miden +testnet client sync
miden +testnet client account
```

If you created a custom genesis config with more wallets or faucets, import each generated `.mac` file that your test needs.

## Web SDK configuration

Use `http://rpc.localhost` for browser gRPC-Web. The `"localhost"` shorthand resolves to the native endpoint `http://localhost:57291`. Pass `proverUrl: "local"` to prove inside the browser or Node process, and set a dedicated `storeName` so localhost state does not mix with testnet state in IndexedDB.

```typescript
import { MidenClient } from "@miden-sdk/miden-sdk";

const client = await MidenClient.create({
  rpcUrl: "http://rpc.localhost",
  proverUrl: "local",
  autoSync: false,
  storeName: "miden-local-dev",
});

await client.sync();
```

### Private note delivery

The RPC service alone does not deliver private notes. For the packaged network, run this in the same shell as the startup command:

```bash
docker compose -p miden-local -f "$network" --profile note-transport up -d
```

Use `--profile note-transport` with `down` as well to stop both services.

For the source build, run this from the `miden-node` directory:

```bash
docker compose --profile note-transport up -d
```

Then pass its browser-facing gRPC-Web URL. For a native client, pass `--note-transport-endpoint http://localhost:57292` to `miden +testnet client init`.

```typescript
const client = await MidenClient.create({
  rpcUrl: "http://rpc.localhost",
  proverUrl: "local",
  noteTransportUrl: "http://ntl.localhost",
  autoSync: false,
  storeName: "miden-local-notes",
});
```

## React SDK configuration

Use the same endpoints through `MidenProvider`. Omit `noteTransportUrl` unless you enabled [private note delivery](#private-note-delivery).

```tsx
import { MidenProvider } from "@miden-sdk/react";
import type { ReactNode } from "react";

export function LocalMidenApp({ children }: { children: ReactNode }) {
  return (
    <MidenProvider
      config={{
        rpcUrl: "http://rpc.localhost",
        storeName: "miden-local-dev",
        prover: "local",
        noteTransportUrl: "http://ntl.localhost",
        autoSyncInterval: 15_000,
      }}
    >
      {children}
    </MidenProvider>
  );
}
```

If the frontend itself runs inside Docker, `localhost` is the frontend container. Use `http://host.docker.internal:57291` on Docker Desktop, or put the frontend and node RPC service on the same Compose network and use the service name.

## Rust client smoke test

The miden-client integration test binary uses the same local network preset:

```bash
git clone --branch v0.19.1 --depth 1 https://github.com/0xMiden/rust-sdk.git miden-rust-sdk
cd miden-rust-sdk

TEST_MIDEN_NETWORK=localhost \
  cargo run --package miden-client-integration-tests --release --locked -- \
  --contains client_builder \
  --jobs 1
```

For broader local runs, use the same `TEST_MIDEN_NETWORK=localhost` environment variable with the repo test targets. Set `TEST_MIDEN_RPC_URL`, `TEST_MIDEN_PROVER_URL`, or `TEST_MIDEN_NOTE_TRANSPORT_URL` only when you need to override one component.

## Browser and proxy notes

- The Compose router serves gRPC-Web on port 80 at `http://rpc.localhost`.
- Do not proxy RPC as JSON. If your dev server or reverse proxy sits between the app and node, preserve gRPC-web requests and response headers.
- When switching between testnet, devnet, and localhost, use a different `storeName` for each chain.

## Debug local failures

For the packaged network, check the logs in the shell where you set `network`:

```bash
docker compose -p miden-local -f "$network" logs
```

For a source build, run `make local-network-logs` from the `miden-node` directory.

Then sync the client and inspect local transaction state:

```bash
miden +testnet client sync
miden +testnet client tx
```

For network notes, query the node for the note processing status:

```bash
miden +testnet client network-note-status <NOTE_ID>
```

The status output includes the processing state, attempt count, latest error, and last attempt block when the node has those details.

To start Testnet wallet setup, see [Developer mode](../wallet/developer-mode.md).
