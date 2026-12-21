---
title: Rust
---

# Rust client

1. [Start a local node](../../../tools/clients/local-node-testing.md#start-a-local-node). A v0.18 client [cannot sync with public Testnet](../../../tools/network.md#network-availability).
2. Run the [Rust client smoke test](../../../tools/clients/local-node-testing.md#rust-client-smoke-test) with `TEST_MIDEN_NETWORK=localhost` to check the connection.

To test a contract offline, start with [your first MASM project](../../../smart-contracts/masm/first-project.md), then try [account components](../../../smart-contracts/masm/account-components.md) and [note scripts](../../../smart-contracts/masm/note-scripts.md).

## v0.17 archive {#running-the-v017-examples}

These recipes use the [v0.17 Rust project](versioned_docs/version-0.17/builder/tutorials/recipes/rust/index.md). The [original runner](https://github.com/0xMiden/tutorials/tree/9baa774000ea75804e4b0b9f59ce67a658b5f7d2/rust-client) only accepts public networks, so these commands cannot run against a local v0.18 node.

- [Deploying a counter contract](versioned_docs/version-0.17/builder/tutorials/recipes/rust/counter_contract_tutorial.md)
- [Creating accounts and faucets](versioned_docs/version-0.17/builder/tutorials/recipes/rust/create_deploy_tutorial.md)
- [Minting, consuming and creating notes](versioned_docs/version-0.17/builder/tutorials/recipes/rust/mint_consume_create_tutorial.md)
- [Minting and transferring an NFT](versioned_docs/version-0.17/builder/tutorials/recipes/rust/nft_mint_transfer.md)
- [Creating notes in MASM](versioned_docs/version-0.17/builder/tutorials/recipes/rust/creating_notes_in_masm_tutorial.md)
- [Creating notes with custom logic](versioned_docs/version-0.17/builder/tutorials/recipes/rust/custom_note_how_to.md)
- [Using unauthenticated notes](versioned_docs/version-0.17/builder/tutorials/recipes/rust/unauthenticated_note_how_to.md)
- [Using mappings in MASM](versioned_docs/version-0.17/builder/tutorials/recipes/rust/mappings_in_masm_how_to.md)
- [Interacting with public smart contracts](versioned_docs/version-0.17/builder/tutorials/recipes/rust/public_account_interaction_tutorial.md)
- [Foreign procedure invocation](versioned_docs/version-0.17/builder/tutorials/recipes/rust/foreign_procedure_invocation_tutorial.md)
- [Reading prices from the Pragma oracle](versioned_docs/version-0.17/builder/tutorials/recipes/rust/oracle_tutorial.md)
- [Delegated proving](versioned_docs/version-0.17/builder/tutorials/recipes/rust/delegated_proving_tutorial.md)
- [Network transactions](versioned_docs/version-0.17/builder/tutorials/recipes/rust/network_transactions_tutorial.md)
