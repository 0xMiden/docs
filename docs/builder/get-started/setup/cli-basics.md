---
sidebar_position: 2
title: CLI Basics
description: Learn essential Miden CLI commands to create and fund your wallet.
---

This guide covers essential Miden CLI commands for creating and funding accounts. Follow [Installation](./installation.md#verify-installation) to select a compatible client and start the local node.

## Create Your First Account

### Generate a New Wallet

In an empty directory, use the client from the `testnet` toolchain with the [local network](../../tools/clients/local-node-testing.md) and create a wallet:

```bash title=">_ Terminal"
miden +testnet client init --local --network localhost
miden +testnet client sync
miden +testnet client new-wallet
```

<details>
<summary>Expected output</summary>

```text
State synced to block <BLOCK_NUMBER>
...
Generated and stored falcon512-poseidon2 authentication key in keystore.
Successfully created new wallet.
To view account details execute miden client account -s 0x01c2996afddb04013395dd5c967a0c
Setting account 0x01c2996afddb04013395dd5c967a0c as the default account ID.
You can unset it with `miden client account --default none`.
```

</details>

After syncing with the latest network state, `new-wallet` creates a basic wallet account with **private** storage locally. Its first successful transaction publishes the account onchain.

On a network that requires invitations, register the account before its first transaction:

```bash title=">_ Terminal"
miden +testnet client account --register <ACCOUNT_ID> --invitation-code <CODE>
```

Use a valid, unused code from the network operator. Skip this step if the account is already allowed or the network does not require invitations.

### View Your Account

List all your accounts:

```bash title=">_ Terminal"
miden +testnet client account
```

<details>
<summary>Expected output</summary>

```text
| Account ID | Kind | Type | Nonce | Status |
|------------|------|------|-------|--------|
| 0x01c2996afddb04013395dd5c967a0c | Regular | private | 0 | New |
```

</details>

View detailed information about your account:

```bash title=">_ Terminal"
miden +testnet client account -s <ACCOUNT_ID>
```

<details>
<summary>Expected output</summary>

```text
Account Information
==================

| Field              | Value                                                                    |
|-------------------|--------------------------------------------------------------------------|
| Address           | mlcl1aqqu9xt2lhdsgqfnjhw4e9n6psdduy35_qr7qqq9wr6w                       |
| Account ID (hex)  | 0x01c2996afddb04013395dd5c967a0c                                        |
| Account Commitment| 0xe0fe5e3e9e307cb64280f8a61ba71dc220c1812a9a683dc53cec9230af9c91d2      |
| Kind              | Regular                                                                   |
| Type              | private                                                                   |
| Code Commitment   | 0xd907718ecd4b88aceef87c6597c9f968cb6d9661d56dc61a68edf4704e0acbaa      |
| Vault Root        | 0x2d2a45733b612b370c67837c9e92262316d7ef884d02a624418fee262203da9a      |
| Storage Root      | 0xf1462e2a434a540bbf036ccedf9b82fa4493dcaf18a6034db9a2c1b810302e36      |
| Nonce             | 0                                                                         |

Assets:

| Asset Type | Faucet | Amount |
|------------|---------|---------|
| | | |

Storage:

| Slot Name                                                | Slot Type | Value/Commitment                                                   |
|----------------------------------------------------------|-----------|--------------------------------------------------------------------|
| miden::standards::auth::singlesig::scheme                | Value     | 0x0200000000000000000000000000000000000000000000000000000000000000 |
| miden::standards::auth::singlesig::pub_key               | Value     | 0x0a8f533f3d7236ff7f2e266cf65a79827509a625442568f12e1c33fab547c52c |
| miden::standards::inspection::storage_schema::commitment | Value     | 0xb5724e35b8267d3be6bfc7d0ce50bfd6cce52de6da9f9e847ab24ac1bf7770f1 |
```

</details>

**Key Account Components:**

- **Account ID**: Unique 120-bit identifier encoding the account visibility and version
- **Vault**: Secure storage for your assets
- **Storage**: Key-value store for account data (255 slots available)
- **Code Commitment**: Hash of the account's smart contract logic
- **Nonce**: Counter that increments with each state change

## Account Management

### Switch Between Accounts

If you have multiple accounts, set which one to use as default:

```bash title=">_ Terminal"
miden +testnet client account --default <ACCOUNT_ID>
```

## Fund Your Account

[Request a funding note](../../tools/clients/local-node-testing.md#fund-an-account) for the wallet you just created. The local funding service sends a public note containing native fee tokens.

After the funding transaction is confirmed, sync and consume the note:

```bash title=">_ Terminal"
miden +testnet client sync
miden +testnet client consume-notes --account <ACCOUNT_ID>
```

With no note IDs specified, `consume-notes` consumes the notes available to that account in groups of up to 40 per transaction by default. Use `--notes-per-tx` to set a limit of 1 to 1,024. Public funding notes are discovered by syncing; you do not need to import a file. If the note is not available yet, wait a few seconds and sync again.

Review the vault changes and new nonce before confirming. This first transaction publishes your wallet onchain and adds the tokens to its vault. Its protocol fee is paid from the native test tokens in the funding note, so the remaining balance is less than the requested amount.

Once the transaction is confirmed, check your account and balance:

```bash title=">_ Terminal"
miden +testnet client sync
miden +testnet client account -s <ACCOUNT_ID>
```

The account now has a nonzero nonce and a funded vault.

<details>
<summary>Using a downloaded funding note</summary>

If you request tokens through a web faucet on your network and download a note file, import it before running the sync and consume commands above:

```bash title=">_ Terminal"
miden +testnet client import <FUNDING_NOTE_FILE>
```

</details>

## Create a New Project

If you already created a project during [installation](./installation.md) (e.g., `my-test-project`), you can continue using it. Otherwise, create a new one:

**Rust Workspace:**

Follow the [Rust project setup](./installation.md#rust-project) to create a workspace with the matching client and contract toolchains.

**Vite Frontend Project:**

```bash title=">_ Terminal"
# Using npm
npx create-vite@latest miden-app --template react-ts
# Using Yarn Classic
yarn create vite miden-app --template react-ts
# Using Yarn 2+
yarn dlx create-vite@latest miden-app --template react-ts
```

Then `cd miden-app`. If Yarn uses Plug'n'Play, run `yarn config set nodeLinker node-modules` in the project so TypeScript 7 can resolve the Vite type definitions. Now [install the React SDK](../../tools/clients/react-sdk/setup.md#install).

## Custom client configuration

Use a fresh directory for each network so the client keeps its store and keys separate. For example, to connect to public Testnet:

```bash title=">_ Terminal"
miden +testnet client init --local --network testnet
```

Available networks:

- `testnet` - Miden's [public test network](../../tools/network.md#network-availability)
- `mainnet` - Mainnet
- `devnet` - Development network
- `localhost` - Local node for testing

### Important Files Created

When you initialize the Miden client with `--local`, a `.miden/` directory is created in your working directory with the following files:

- **`.miden/miden-client.toml`**: Configuration file with network settings
- **`.miden/store.sqlite3`**: Database storing your account data and transaction history
- **`.miden/keystore/`**: Directory containing your private keys (keep secure!)
- **`.miden/packages/`**: Pre-built account component packages

:::danger
Private keys in the `.miden/keystore/` directory are **not encrypted**. Keep these files secure and never share them.
:::

To use your global client configuration, run `miden +testnet client` commands from a
directory that does not contain `./.miden/miden-client.toml`. Local lookup is
limited to the current working directory, and the CLI falls back to the global
configuration when that local file is absent. You do not need to delete the
local directory to switch.

`miden +testnet client clear-config` is destructive cleanup, not a configuration
switch. It recursively removes the entire local `.miden/` directory, including
the store and private keys; when no local `.miden/` directory exists, it falls
back to removing the global directory. Its confirmation prompt does not
enumerate that state. Use it only for confirmed disposable client state after
preserving anything you need.

---
