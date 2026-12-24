---
sidebar_position: 3
title: Deploy Your Contract
description: Use the native Rust client to create and fund a public MASM counter, publish an increment note and verify the committed result on a local network.
---

# Deploy Your Contract

The counter becomes visible onchain when its first state change commits. In this example that happens when the account consumes a funding note. At that point its count is still zero. You'll then publish and consume an increment note to change it to one.

## Understanding the Integration Folder

From your [project root](./create.md#setting-up-your-project), inspect the native Rust crate.

```bash title=">_ Terminal"
ls integration/src integration/src/bin integration/tests
```

```text
integration/
├── Cargo.toml
├── src/
│   ├── bin/
│   │   ├── assemble.rs           # Assemble and check the packages
│   │   └── increment_count.rs    # Run the funded counter demo
│   ├── funding.rs                # Discover and consume fee notes
│   ├── helpers.rs                # Create the client and accounts, wait for commitment
│   ├── packages.rs               # Assemble, link and load the two packages
│   └── lib.rs                    # Export the shared modules
└── tests/
    └── counter_test.rs           # Execute the counter on MockChain
```

The client and the tests load the same packages. You can run [MockChain](./test.md) before starting a node.

## The Increment Count Script

### Running the Script

Start a [local v0.18.4 network](../../tools/clients/local-node-testing.md#start-a-local-node) with RPC on port 57291 and the funding service on port 50401. Use a fresh project for a new genesis. The local demo stores its SQLite database and keys under `integration/.miden-local-v0.19/`. Keep previous stores and keys separate.

:::warning Public demo account
The counter uses `NoAuth`. Anyone can execute transactions on it, including spending assets. Use disposable accounts and test tokens only.
:::

From the workspace root, run the demo on localhost. The `--` separator passes `--local` to the binary.

```bash title=">_ Terminal"
(cd integration && cargo run --release --locked --bin increment_count -- --local)
```

Leave it running. When the client prints `Counter account ID` and `Sender account ID`, [request a public funding note](../../tools/clients/local-node-testing.md#fund-an-account) for **each** ID. In another terminal run the following command twice, replacing the example ID with each full hex ID, including `0x`.

```bash title=">_ Second terminal"
ID=0x...
curl -fsS http://localhost:50401/request-funds \
  -H 'Content-Type: application/json' \
  -d "{\"account_id\":\"$ID\",\"amount\":1000000}"
```

The funding service queues a payment. Let the client sync, discover the notes and consume them. You don't need to paste the serialized notes into the program.

<details>
<summary>Expected output</summary>

Your block numbers, IDs and balances will differ. Look for both funding transactions and the two separate increment transactions.

```text
Latest block: ...
Counter account ID: 0x...
Sender account ID: 0x...
Request public funding notes for both accounts at http://localhost:50401/request-funds
...
Funding transaction ID: ...
Transaction ... committed in block ...
Funded ...: ... native fee units
Funding transaction ID: ...
Transaction ... committed in block ...
Funded ...: ... native fee units
Counter note hash: "0x..."
Note publish transaction ID: "0x..."
Transaction ... committed in block ...
Consume transaction ID: "0x..."
Transaction ... committed in block ...
Verified committed counter value: 1
```

</details>

The other network option, `--testnet`, creates accounts and submits transactions to public Testnet. It uses a different store, faucet and prover. Keep `--local` for this walkthrough. The [agentic local validator](../../agentic/first-app.md#validate-on-a-real-local-node) exercises the same packages on a separate fee-free chain.

## Script Breakdown

Open `integration/src/bin/increment_count.rs`. The excerpts below follow the order of execution.

### Building Contracts from Source

```rust
let packages = CounterPackages::build()?;
```

This calls the [assembler](./create.md#building-your-contracts) before connecting to the network. The host reads `counter-account.masp` and `increment-note.masp` from `contracts/target/` and checks their dependency relationship. To load an existing pair in a different program, call `CounterPackages::load` with that directory.

### Client Setup

```rust
let ClientSetup {
    mut client,
    keystore,
} = setup_client(network).await?;

let sync_summary = client.sync_state().await?;
println!("Latest block: {}", sync_summary.block_num);
```

With `--local`, the helper selects `ClientBuilder::for_localhost()` and proves transactions locally. Sync supplies the chain tip and protocol configuration, including the native fee asset.

### Creating the Counter Account

```rust
let counter_storage_slot = counter_storage_slot()?;
let mut init_storage_data = InitStorageData::default();
init_storage_data
    .insert_map_entry(counter_storage_slot.clone(), COUNTER_STORAGE_KEY, 0_u64)
    .context("Failed to seed counter storage")?;
let counter_cfg = AccountCreationConfig {
    init_storage_data,
    ..Default::default()
};

// create counter account
let counter_account =
    create_account_from_package(&mut client, Arc::new(packages.account), counter_cfg)
        .await
        .context("Failed to create counter account")?;
```

The host seeds the map with zero at `[0, 0, 0, 1]`. The helper calls `AccountComponent::from_package` to validate this data against the attached schema. It adds the counter, `BasicWallet` and `NoAuth` to a public account. BasicWallet lets the account receive standard payments. NoAuth removes the signature requirement, but the account still pays fees.

### Creating and Funding the Sender

```rust
let sender_cfg = AccountCreationConfig::default();
let sender_account = create_basic_wallet_account(&mut client, keystore, sender_cfg)
    .await
    .context("Failed to create sender wallet account")?;
println!("Counter account ID: {}", counter_account.id().to_hex());
println!("Sender account ID: {}", sender_account.id().to_hex());
let faucet = match network {
    DemoNetwork::Local => "http://localhost:50401/request-funds",
    DemoNetwork::Testnet => "https://faucet.testnet.miden.io/",
};
println!("Request public funding notes for both accounts at {faucet}");
ensure_accounts_funded(&mut client, &[counter_account.id(), sender_account.id()]).await?;
```

The sender is a separate wallet with a signing key. The funding helper checks admission for both accounts and waits up to ten minutes per account. It checks the standard P2ID script and the native fee asset in each payment. The distribution account that sent the payment can differ from the asset issuer. After committing each funding transaction the client checks the balance.

### Creating the Increment Note

```rust
let counter_note = NoteBuilder::new(sender_account.id(), client.rng())
    .package(packages.note)
    .tag(0)
    .build()
    .context("Failed to create counter note from package")?;
println!("Counter note hash: {:?}", counter_note.id().to_hex());
```

The note builder takes the assembled script and generates a fresh serial number. The printed hash identifies this particular note. Tag zero is a discovery tag. It does not restrict which compatible counter can consume the note.

### Publishing the Note

```rust
let note_publish_request = TransactionRequestBuilder::new()
    .own_output_notes(vec![counter_note.clone()])
    .build()
    .context("Failed to build note publish transaction request")?;

let note_publish_tx_id = client
    .submit_new_transaction(sender_account.id(), note_publish_request)
    .await
    .context("Failed to create note publish transaction")?;

println!(
    "Note publish transaction ID: {:?}",
    note_publish_tx_id.to_hex()
);
wait_for_commit(&mut client, note_publish_tx_id).await?;
```

The sender publishes the note as its own output. The client keeps a copy of that exact note and waits for the publication transaction to commit. A fee-paying transaction may also produce a fee note, so the first output need not be the increment note.

### Note Consumption

```rust
let consume_note_request = TransactionRequestBuilder::new()
    .input_notes([(counter_note, None)])
    .build()
    .context("Failed to build consume note transaction request")?;

let consume_tx_id = client
    .submit_new_transaction(counter_account.id(), consume_note_request)
    .await
    .context("Failed to create consume note transaction")?;

println!("Consume transaction ID: {:?}", consume_tx_id.to_hex());
wait_for_commit(&mut client, consume_tx_id).await?;
```

The counter consumes the published note in a second transaction. Its script checks the count before and after the write. `wait_for_commit` syncs until the transaction commits, is discarded or times out.

### Reading Committed Storage

```rust
let counter_account = client
    .get_account(counter_account.id())
    .await?
    .context("Missing counter account")?;
let count = counter_account.storage().get_map_item(
    &counter_storage_slot,
    StorageMapKey::new(COUNTER_STORAGE_KEY),
)?[0]
    .as_canonical_u64();
ensure!(count == 1, "Expected counter value 1, got {count}");
println!("Verified committed counter value: {count}");
```

Save the counter ID. You can [read the same entry in Rust or TypeScript](../read-storage.md#reading-a-counter-by-key) without creating another account. Running the deployment command again creates a fresh counter.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Missing package or dependency mismatch | Reassemble both projects from one checkout and check the deployed component's procedure roots. |
| Registration required | Follow the admission process for this chain before requesting funds. |
| Funding timeout | Check the chain, both recipient IDs, payment script and fee asset. A funding response alone does not establish a committed balance. |
| Discarded transaction | Read the reported cause and check the current account and note state. |
| Commitment timeout | Sync and inspect the printed transaction ID before retrying. A timeout does not cancel the transaction. |
| Unexpected count | Check the account ID, slot, key and element zero. Other users can change a public NoAuth counter. |

## Next Steps

[Test Your Contract](./test.md) on MockChain to check a rejected consumption and two consecutive increments.
