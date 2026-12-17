---
title: Create account
sidebar_position: 1
---

In this section, we show you how to create a new local Miden account and how to receive funds from the public Miden faucet website.

## Configure the Miden client

The Miden client facilitates interaction with the Miden rollup and provides a way to execute and prove transactions.

:::tip
Check the [Miden client documentation](../cli/index.md) for more information.
:::

1. If you haven't already done so as part of another tutorial, open your terminal and create a new directory to store the Miden client.

   ```sh
   mkdir miden-client
   cd miden-client
   ```

2. Install the Miden client.

   ```sh
   cargo install miden-client-cli --version 0.19.1 --locked
   ```

   You can now use the `miden-client --version` command to verify the installed version.

3. Initialize a local Testnet client. The Note Transport endpoint is for the later private transfer between users.

   ```sh
   miden-client init --local --network testnet --note-transport-endpoint https://transport.testnet.miden.io
   ```

   Run the rest of the commands from this directory.

## Create a new Miden account

1. Create a new wallet account using the following command:

   ```sh
   miden-client new-wallet
   ```

2. List all created accounts by running the following command:

   ```sh
   miden-client account -l
   ```

   Save the hexadecimal account ID for the next steps.

:::tip Networks with an account allowlist
Some networks only create accounts that were registered with an invitation code. If the network you use is one of them, register the account before you continue, using the code the network operator gave you:

```sh
miden-client account --register <ACCOUNT_ID> --invitation-code <CODE>
```

Such a network usually also funds the registered account with a public note, so after [syncing](#sync-the-client) you may already have a note to consume without requesting tokens from the faucet. See [Registering an account on the network allowlist](../cli/index.md#registering-an-account-on-the-network-allowlist).
:::

## Request tokens from the public faucet

1. Copy the hexadecimal account ID from `miden-client account -l`.
2. Paste it into the [Miden Testnet faucet](https://faucet.testnet.miden.io/), choose an amount and click **Send tokens**.
3. The faucet sends a public note. Go straight to [Sync the client](#sync-the-client).

## Import the note into the Miden client

This step is optional. If another sender gave you a private note file through a separate channel, import it before syncing.

```sh
miden-client import <path-to-note>/note.mno
```

Importing the file gives the client the note details. Syncing lets it verify inclusion on the network.

### Sync the client

Once the transaction is included in a block, sync the client and list your notes.

```sh
miden-client sync
miden-client notes --list
```

Find the input note addressed to your account. If it has not appeared or is still `Expected`, wait for another block and sync again.

## Consume the note & receive the funds

1. Once the input note is `Committed`, inspect its assets and check the recipient before consuming it.

   ```sh
   miden-client notes --show <Note-Id>
   miden-client account -l
   ```

2. Consume the note to credit your account. Review the transaction and its fee before confirming.

   ```sh
   miden-client consume-notes --account <Account-Id> <Note-Id>
   ```

3. While the transaction is pending, the note can appear as `Processing`. Sync again after inclusion and check that it is `Consumed`.

   ```sh
   miden-client sync
   miden-client notes --list
   ```

## View confirmations

Check the balance in the account's vault. The transaction fee reduces the amount you receive.

```sh
miden-client account --show <Account-Id>
```

For the transfer examples, use the issuer of the asset you received. The account on the faucet website funds requests. It differs from the USDCx issuer. For the [Testnet native asset](https://status.testnet.miden.io/), the issuer is `0x4cbdcaffe75f0a317482224dae6436`. Check the network and asset before reusing this ID.

## Congratulations!

You have successfully configured and used the Miden client to interact with a Miden rollup and faucet.

You have performed basic Miden rollup operations like submitting proofs of transactions, generating and consuming notes.

For more information on the Miden client, refer to the [Miden client documentation](../../index.md).

## Debugging tips

- For a fresh start, initialize a local client in a new directory. Keep your original database and keystore.

- Getting an error? If you initialized the client with `--local`, run `miden-client` from the directory containing `.miden`.
