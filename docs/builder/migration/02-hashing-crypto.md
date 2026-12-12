---
sidebar_position: 2
title: "Hashing & Crypto Changes"
description: "Handle invalid MMR openings on VM v0.36 and import external secp256k1 public keys."
---

# Hashing & crypto changes

If you verify block inclusion yourself, keep the MMR peaks together with the authenticated block height they belong to. `MmrPeaks::verify` has the same signature as in v0.17. VM v0.36 changes how it checks the opening.

## Verify against the expected forest

The verifier uses the leaf position and the **trusted peaks' forest** to select the tree, its peak and the leaf's relative position. A leaf outside that forest returns `MmrError::PositionNotFound`. A path whose depth differs from that tree's height returns `MmrError::InvalidMerklePath`. Code that only handles a root mismatch must also handle these errors.

```rust
use miden_core::Word;
use miden_crypto::merkle::mmr::{MmrError, MmrPeaks, MmrProof};

fn verify_leaf(peaks: &MmrPeaks, leaf: Word, proof: MmrProof) -> Result<(), MmrError> {
    peaks.verify(leaf, proof)
}
```

If an old fixture fails, check that its leaf position, path and authenticated peaks refer to the same forest. A client using the standard block header inclusion checks inherits this validation from the protocol. [VM v0.36.0 release](https://github.com/0xMiden/miden-vm/releases/tag/v0.36.0) · [Protocol v0.18.0 release](https://github.com/0xMiden/protocol/releases/tag/v0.18.0)

## Check sparse Merkle paths

Starting with [VM v0.36.4](https://github.com/0xMiden/miden-vm/releases/tag/v0.36.4), `PartialSmt::add_path` requires a path of depth 64. A different depth returns `MerkleError::InvalidPathLength(64)` and leaves the tree unchanged. If you construct proofs yourself, check the logical depth of the sparse path. Empty siblings can be implicit, so counting the supplied hashes gives the wrong depth.

## Import external ECDSA keys

For the `ecdsa_k256_keccak` scheme, `PublicKey::from_sec1_bytes` and `PublicKey::from_hex` accept compressed and uncompressed SEC1 public keys. This is useful when your signer or validator supplies a public key in hex. Pass the `0x` prefix to `from_hex`. Existing accounts can keep using their signing keys. For reading a Web account's key commitments, see [account changes](./03-account-changes.md). [Key parsing implementation](https://github.com/0xMiden/miden-vm/blob/v0.36.1/crates/crypto/src/dsa/ecdsa_k256_keccak/mod.rs)
