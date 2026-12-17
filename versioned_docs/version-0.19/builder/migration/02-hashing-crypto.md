---
sidebar_position: 2
title: "Block Signatures & Chain Sync"
description: "Verify a checkpoint with its parent's validator quorum and update custom NodeRpcClient implementations for SyncChainMmrV2."
---

# Block signatures & chain sync

If you use `client.sync_state().await?` in Rust or `await client.sync()` in the Web SDK, keep that call. This page covers applications that verify blocks or implement their own RPC client.

## Verify a block with its parent's validators

In v0.18, a block needed a signature from every validator in key order. Now `ValidatorConfig::new(keys, quorum)` accepts a quorum from one through the number of keys. Any subset of validators that meets the quorum can sign in any order. Use `verify_against` wherever you paired signatures with keys by position or checked for one signature per key.

On Testnet, block 1,841,998 specified a quorum of two out of two. **Both validators signed block 1,841,999**, whose header set the quorum to one out of two. For block 1,842,000, either signature would have sufficed. Both validators signed that block too.

```rust
use miden_protocol::block::{
    BlockHeader, BlockSignatures, SignatureVerificationError, ValidatorConfig,
};

fn verify_signatures(
    header: &BlockHeader,
    signatures: &BlockSignatures,
    trusted: &ValidatorConfig,
) -> Result<(), SignatureVerificationError> {
    signatures.verify_against(header.commitment(), trusted)
}
```

Pass the configuration from the last trusted header. The [verifier](https://github.com/0xMiden/protocol/blob/v0.19.0/crates/miden-protocol/src/block/block_signatures.rs) checks every signature. An invalid or duplicate signer fails verification even if the other signatures meet the quorum. Existing v0.18 blocks still decode with the new verifier.

| v0.18 error | v0.19 handling |
| --- | --- |
| `ValidatorConfigError::QuorumMustEqualValidatorCount` | Match `QuorumOutOfRange { quorum, count }` for zero or more than the number of keys. |
| `SignatureVerificationError::SignatureCountMismatch` | Match `QuorumNotMet { quorum, actual }` for too few signatures. |
| `InvalidSignatureAtPosition { position }` | The signature at that position matched no validator key. Handle `DuplicateSigner { public_key }` separately. |

## Update a custom RPC client

Keep `sync_chain_mmr` for older nodes. Implement [`NodeRpcClient::sync_chain_mmr_v2`](https://github.com/0xMiden/rust-sdk/blob/v0.19.1/crates/rust-client/src/rpc/mod.rs) as well and add `RpcEndpoint::SyncChainMmrV2` to endpoint matches. For a wrapper around another RPC client, delegate the new method to the corresponding endpoint.

```rust title="Inside impl NodeRpcClient, where self.inner is the wrapped client"
async fn sync_chain_mmr_v2(
    &self,
    current_block_height: BlockNumber,
    upper_bound: SyncTarget,
) -> Result<ChainMmrInfo, RpcError> {
    self.inner.sync_chain_mmr_v2(current_block_height, upper_bound).await
}
```

Import `ChainMmrInfo` and `SyncTarget` from `miden_client::rpc::domain::sync`, `RpcError` from `miden_client::rpc` and `BlockNumber` from `miden_protocol::block`. Add `chain_tip` to [`ChainMmrInfo`](https://github.com/0xMiden/rust-sdk/blob/v0.19.1/crates/rust-client/src/rpc/domain/sync.rs) fixtures. For the old endpoint, set it to `block_to`. V2 can return a checkpoint below the tip.

## Follow checkpoints to the tip

1. Request V2 from the last verified height. Keep the same `SyncTarget` (committed or proven) throughout the sync.
2. Check that `block_from` equals the requested height, `block_from <= block_to <= chain_tip` and the header is for `block_to`. When following the tip, reject an empty range below it. At the tip, keep the trusted header. The client skips signature verification when it makes no progress.
3. For an advancing range, verify the signatures with the trusted configuration. Apply the chain MMR delta and compare the resulting peaks commitment with the header's chain commitment **before** adding the header. Check any supplied protocol configuration against its commitment.
4. Add the verified header to the MMR and use its validator configuration for the next call. While `block_to < chain_tip`, continue from `block_to`.

The [raw gRPC request](https://github.com/0xMiden/node/blob/v0.18.4/proto/proto/rpc.proto) also accepts a fixed `target_height`. If you set it, send the same height on each call and stop there even when `chain_tip` is higher. For an empty range, compare the returned header with the trusted one. The [Rust gRPC client](https://github.com/0xMiden/rust-sdk/blob/v0.19.1/crates/rust-client/src/rpc/tonic_client/mod.rs) leaves that field unset.

In the Web SDK, the standalone [`RpcClient.syncChainMmr`](https://github.com/0xMiden/web-sdk/blob/v0.19.1/crates/web-client/src/rpc_client/block.rs) calls the original endpoint. For a wallet, use `await client.syncChain()` on a `MidenClient` to follow validator changes and update the store.
