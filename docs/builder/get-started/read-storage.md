---
sidebar_position: 4
title: Read Storage Values
description: Learn how to query account storage data and interact with deployed smart contracts.
---

# Read Storage Values

Let's explore how to interact with public accounts and retrieve their storage data.

## Understanding Account Storage

Miden accounts contain several types of data you can read.

**Account Components:**

- **Vault**: Contains the account's assets (tokens)
- **Storage**: Key-value data store with up to 255 slots
- **Code**: The account's smart contract logic (MAST root)
- **Nonce**: Nonce that increments with each state change to prevent double spend

**Storage Visibility:**

- **Public accounts**: All data is publicly accessible and can be read by anyone
- **Private accounts**: Only commitments are public; full data is held privately

## Set Up Development Environment

To run the code examples in this guide, you'll need to set up a development environment. If you haven't already, follow the setup instructions in the [Accounts](./accounts#set-up-development-environment) guide.

## Reading from a Public Smart Contract

The local network's USDCx faucet is a public account. Read its token configuration without deploying a contract. The network's protocol configuration identifies the faucet, so the example works with a fresh genesis.

### Reading the token decimals

Run `cargo run --bin read-decimals --release --locked` for Rust, or call `demo()` for TypeScript.

```rust title="integration/src/bin/read-decimals.rs"
use miden_client::{
    account::component::FungibleFaucet,
    builder::ClientBuilder,
    keystore::FilesystemKeyStore,
    rpc::Endpoint,
};
use miden_client_sqlite_store::ClientBuilderSqliteExt;
use std::sync::Arc;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    // Initialize RPC connection
    let endpoint = Endpoint::localhost();
    let timeout_ms = 10_000;

    // Initialize keystore
    let keystore_path = std::path::PathBuf::from("./keystore");
    let keystore =
        Arc::new(FilesystemKeyStore::new(keystore_path).unwrap());

    let store_path = std::path::PathBuf::from("./store.sqlite3");

    // Connect to the local node.
    // NOTE: The client is our entry point to the Miden network.
    // All interactions with the network go through the client.
    let mut client = ClientBuilder::new()
        .grpc_client(&endpoint, Some(timeout_ms))
        .sqlite_store(store_path)
        .authenticator(keystore.clone())
        .build()
        .await?;

    client.sync_state().await?;

    let header = client.get_latest_block_header().await?;
    let config = client.get_protocol_config(header.protocol_config_commitment()).await?;
    let faucet_id = config.fee_asset_id().faucet_id();
    client.import_account_by_id(faucet_id).await?;

    let faucet = client
        .get_account(faucet_id)
        .await?
        .ok_or_else(|| anyhow::anyhow!("Account not found"))?;
    let token_config = faucet.storage().get_item(FungibleFaucet::token_config_slot())?;
    println!("Decimals: {}", token_config[2].as_canonical_u64());

    Ok(())
}
```

```typescript title="src/demo.ts"
import { MidenClient } from "@miden-sdk/miden-sdk";

export async function demo() {
    // Connect to the local node.
    const client = await MidenClient.create({ rpcUrl: "http://rpc.localhost", autoSync: true });

    const faucet = await client.accounts.getOrImport(await client.feeFaucetId());
    const slot = "miden::standards::faucets::fungible::token_config";
    const config = faucet.storage().getItem(slot);
    if (!config) throw new Error("Token configuration not found");
    console.log("Decimals:", Number(config.toU64s()[2]));
}
```

<details>
<summary>Expected output</summary>

```text
Decimals: 6
```

</details>

The four elements of `token_config` are the current supply, maximum supply, decimals and token symbol.

### Reading a counter by key

Use the ID of any public counter on the same local chain that uses the map and key below. Reading it requires no deployment or transaction. If you already ran the [deployment example](./your-first-smart-contract/deploy.md), use the `Counter account ID` it printed.

The MASM component uses the map slot `counter_account::counter_contract::count_map`. Both clients pass the raw key `[0, 0, 0, 1]`. The returned word is `[count, 0, 0, 0]`, so read element zero. A missing map entry represents zero.

In the decimals example keep the client setup and sync, then replace the code from the block header lookup through the decimals output. Keep the final `Ok(())` in Rust.

```rust
use miden_client::account::{AccountId, StorageMapKey};
use integration::helpers::{counter_storage_slot, COUNTER_STORAGE_KEY};

let id = AccountId::from_hex(&std::env::var("COUNTER_ID")?)?;
client.import_account_by_id(id).await?;
let counter = client.get_account(id).await?.ok_or_else(|| anyhow::anyhow!("Account not found"))?;
let count = counter.storage().get_map_item(
    &counter_storage_slot()?,
    StorageMapKey::new(COUNTER_STORAGE_KEY),
)?;
println!("Count: {}", count[0].as_canonical_u64());
```

```typescript
const id = window.prompt("Counter account ID");
if (!id) throw new Error("Missing account ID");
const counter = await client.accounts.getOrImport(id);
const key = Word.newFromFelts([new Felt(0n), new Felt(0n), new Felt(0n), new Felt(1n)]);
const count = counter.storage().getMapItem("counter_account::counter_contract::count_map", key);
if (!count) throw new Error("Counter entry not found");
console.log("Count:", count.toU64s()[0].toString());
```

For Rust, remove the unused `FungibleFaucet` import, save as `integration/src/bin/read-counter.rs`, and run the following command with the hex ID.

```bash
COUNTER_ID=0x... cargo run --release --locked --bin read-counter
```

For TypeScript, add `Felt` and `Word` to the SDK import. Replace the faucet lookup and output after client creation with the snippet above and paste the same ID when prompted. Both clients print `Count: 1` after the first increment and `Count: 2` after another committed increment. If the count is stale, sync and fetch the account again.

## Reading Account Token Balances

You can also query the assets (tokens) held by an account. This example uses the native-fee funding helpers from [Notes & Transactions](./notes#bootstrap-native-fee-funding). Add those helpers first, then keep the program running while you fund the faucet and Alice at their prompts.

```rust title="integration/src/bin/token-balance.rs"
use miden_client::{
    account::{
        component::{
            AuthScheme, AuthSingleSig, BasicWallet, BurnPolicy, FungibleFaucet, MintPolicy,
            TokenName, TokenPolicyManager, TransferPolicy,
            create_singlesig_user_fungible_faucet,
        },
        Account, AccountBuilder, AccountType,
    },
    asset::{AssetAmount, AssetId, FungibleAsset, TokenSymbol},
    auth::{Approver, AuthSecretKey},
    builder::ClientBuilder,
    keystore::{FilesystemKeyStore, Keystore},
    note::NoteType,
    rpc::Endpoint,
    transaction::TransactionRequestBuilder,
};
use miden_client_sqlite_store::ClientBuilderSqliteExt;
use rand::Rng;
use std::sync::Arc;
use tokio::time::Duration;
use integration::demo_funding::fund_account;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    // Initialize RPC connection
    let endpoint = Endpoint::localhost();
    let timeout_ms = 10_000;

    // Initialize keystore
    let keystore_path = std::path::PathBuf::from("./keystore");
    let keystore =
        Arc::new(FilesystemKeyStore::new(keystore_path).unwrap());

    let store_path = std::path::PathBuf::from("./store.sqlite3");

    // Connect to the local node.
    // NOTE: The client is our entry point to the Miden network.
    // All interactions with the network go through the client.
    let mut client = ClientBuilder::new()
        .grpc_client(&endpoint, Some(timeout_ms))
        .sqlite_store(store_path)
        .authenticator(keystore.clone())
        .build()
        .await?;

    client.sync_state().await?;

    //------------------------------------------------------------
    // CREATING A FAUCET, MINTING AND CONSUMING TOKENS
    //------------------------------------------------------------

    // Account seeds
    let mut alice_seed = [0u8; 32];
    client.rng().fill_bytes(&mut alice_seed);
    let mut faucet_seed = [0u8; 32];
    client.rng().fill_bytes(&mut faucet_seed);

    // Faucet parameters
    let symbol = TokenSymbol::new("TEST")?;
    let decimals = 8;
    let max_supply = AssetAmount::from(1_000_000u32);

    // Generate key pair
    let alice_key_pair = AuthSecretKey::new_falcon512_poseidon2();
    let faucet_key_pair = AuthSecretKey::new_falcon512_poseidon2();

    // Build the account
    let account_builder = AccountBuilder::new(alice_seed)
        .account_type(AccountType::Public)
        .with_component(AuthSingleSig::new(Approver::new(
            alice_key_pair.public_key().to_commitment(),
            AuthScheme::Falcon512Poseidon2,
        )))
        .with_component(BasicWallet);

    // Build the faucet
    let faucet = FungibleFaucet::builder()
        .name(TokenName::new("Test Token")?)
        .symbol(symbol)
        .decimals(decimals)
        .max_supply(max_supply)
        .build()?;
    let policies = TokenPolicyManager::builder()
        .active_mint_policy(MintPolicy::allow_all())
        .active_burn_policy(BurnPolicy::allow_all())
        .active_send_policy(TransferPolicy::allow_all())
        .active_receive_policy(TransferPolicy::allow_all())
        .build();

    let alice_account = account_builder.build()?;
    let faucet_auth = AuthSingleSig::new(Approver::new(
        faucet_key_pair.public_key().to_commitment(),
        AuthScheme::Falcon512Poseidon2,
    ));
    let faucet_account = create_singlesig_user_fungible_faucet(
        faucet_seed,
        faucet,
        faucet_auth,
        policies,
        AccountType::Public,
    )?;

    println!("Alice's account ID: {}", alice_account.id().to_hex());
    println!("Faucet account ID: {}", faucet_account.id().to_hex());

    // Add accounts to client
    client.add_account(&alice_account, false).await?;
    client.add_account(&faucet_account, false).await?;

    // Add keys to keystore
    keystore.add_key(&alice_key_pair, alice_account.id()).await?;
    keystore.add_key(&faucet_key_pair, faucet_account.id()).await?;

    // The faucet mints; Alice later consumes. Fund both before either transaction.
    fund_account(&mut client, faucet_account.id()).await?;
    fund_account(&mut client, alice_account.id()).await?;

    let amount: u64 = 1000;
    // The faucet factory encodes callback support in the faucet account ID because
    // transfer policies are configured above.
    let fungible_asset = FungibleAsset::new(faucet_account.id(), amount)?;

    // Mint the asset to Alice — this creates a P2ID note she can consume.
    let transaction_request = TransactionRequestBuilder::new().build_mint_fungible_asset(
        fungible_asset,
        alice_account.id(),
        NoteType::Public,
        client.rng(),
    )?;
    client
        .submit_new_transaction(faucet_account.id(), transaction_request)
        .await?;
    client.sync_state().await?;

    // Public notes must be committed to a block before they can be consumed.
    // Poll until the network includes our mint note in a block.
    println!("Waiting for note to be consumable...");
    loop {
        client.sync_state().await?;

        let consumable_notes = client
            .get_consumable_notes(Some(alice_account.id()))
            .await?;

        if consumable_notes.is_empty() {
            tokio::time::sleep(Duration::from_secs(2)).await;
            continue;
        }

        let notes: Vec<miden_client::note::Note> = consumable_notes
            .into_iter()
            .map(|(record, _)| record.try_into().expect("Failed to convert to Note"))
            .collect();

        let consume_tx_request = TransactionRequestBuilder::new().build_consume_notes(notes)?;
        client
            .submit_new_transaction(alice_account.id(), consume_tx_request)
            .await?;
        client.sync_state().await?;

        break;
    }

    //------------------------------------------------------------
    // READ TOKEN BALANCE OF AN ACCOUNT
    //------------------------------------------------------------

    // Fetch the account again so the vault reflects the consumed note.
    let alice_account: Account = client
        .get_account(alice_account.id())
        .await?
        .ok_or_else(|| anyhow::anyhow!("Account not found"))?
        .try_into()?;

    let asset_id = AssetId::new_fungible(faucet_account.id());
    let balance = alice_account.vault().get_balance(asset_id)?;

    println!("Alice's TEST token balance: {}", balance);

    Ok(())
}
```

```typescript title="src/demo.ts"
import { FaucetType, MidenClient } from "@miden-sdk/miden-sdk/mt";
import { fundAccount } from "./funding";

export async function demo() {
    // Connect to the local node.
    const client = await MidenClient.create({ rpcUrl: "http://rpc.localhost", autoSync: true });

    // Create Alice's account and a faucet.
    const alice = await client.accounts.create({
        storage: "public",
    });
    console.log("Alice's account ID:", alice.id().toString());

    const decimals = 8;
    const maxSupply = 1_000_000n;
    const faucet = await client.accounts.create({
        type: FaucetType.FungibleFaucet,
        symbol: "TEST",
        decimals,
        maxSupply,
        storage: "public",
    });
    console.log("Faucet account ID:", faucet.id().toString());

    // The faucet mints; Alice later consumes. Fund both before either transaction.
    await fundAccount(client, faucet.id());
    await fundAccount(client, alice.id());

    // Mint 1000 tokens to Alice and consume the resulting P2ID note.
    await client.transactions.mint({
        account: faucet.id(),
        to: alice.id(),
        amount: 1000n,
        type: "public",
        waitForConfirmation: true,
    });

    console.log("Waiting for note to be consumable...");
    const notes = await client.notes.listAvailable({ account: alice.id() });
    await client.transactions.consume({
        account: alice.id(),
        notes: [notes[0]],
        waitForConfirmation: true,
    });

    // Fetch Alice again so the vault reflects the consumed note.
    const updatedAlice = await client.accounts.get(alice.id());
    if (!updatedAlice) {
        throw new Error("Alice's account was not found");
    }

    const balance = updatedAlice.vault().getBalance(faucet.id());
    console.log("Alice's TEST token balance:", Number(balance));
}
```

<details>
<summary>Expected output</summary>

```text
Alice's account ID: 0x3d1291b0cded8ad10c849767a52c8a
Faucet account ID: 0x3eb88bcfdd9054513ed95994550c59
Waiting for note to be consumable...
Alice's TEST token balance: 1000
```

</details>

---
