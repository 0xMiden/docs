---
title: Peer-to-peer transfer
sidebar_position: 2
---

In this section, we show you how to execute transactions and send funds to another account using the Miden client and [public notes](../../../../smart-contracts/notes/note-types.md).

:::info Important: Prerequisite steps
- You should have already followed the [prerequisite steps](index.md#prerequisites) and [create account](create-account-use-faucet) documents.
- You should have *not* reset the state of your local client.
:::

## Create a second client

:::tip
Remember to use the [Miden client documentation](../cli/index.md) for clarifications.
:::

This is an alternative to the [private P2P transactions](p2p-private) process.

In this tutorial, we use two different clients to simulate two different remote users who don't share local state.

To do this, we use two terminals with their own state (using their own `miden-client.toml`).

1. Create a new directory to store the new client.

    ```sh
    mkdir miden-client-2
    cd miden-client-2
    ```

2. Initialize a local configuration for the second client.

    ```sh
    miden-client init --local --network testnet
    ```

3. On the new client, create a new [basic account](../../../../smart-contracts/accounts/introduction.md):

    ```sh
    miden-client new-wallet --account-type public
    ```

    We refer to this account as _Account C_. Note that we set the account visibility to `public`, which means that the account details are public and its latest state can be retrieved from the node.

4. List and view the account with the following command:

      ```sh
      miden-client account -l
      ```

## Transfer assets between accounts

1. Now we can transfer some of the tokens we received from the faucet to our new account C. Remember to switch back to `miden-client` directory, since you'll be making the txn from Account ID A.

    To do this, from the first client run:

    ```sh
    miden-client transfer --sender <basic-account-id-A> --target <basic-account-id-C> --asset 50::<faucet-account-id> --note-type public
    ```

    :::note
    Use the [issuer of the received asset](./create-account-use-faucet.md#view-confirmations) for `<faucet-account-id>`. With a faucet ID, `50` means 50 base units (0.000050 USDCx on Testnet).
    :::

    This generates a Pay-to-ID (`P2ID`) note containing `50` base units, transferred from one account to the other. As the note is public, the second account can receive the necessary details by syncing with the node.

2. Once the transfer is included in a block, sync the new client.

    ```sh
    miden-client sync
    ```

3. At this point, we should have received the public note details.

    ```sh
    miden-client notes --list
    ```

    Because the note was retrieved from the node, the commit height will be included and displayed.

4. Have account C consume the note.

    ```sh
    miden-client consume-notes --account <regular-account-ID-C> <input-note-id>
    ```

    :::tip
    It's possible to use a short version of the note id: 7 characters after the `0x` is sufficient, e.g. `0x6ae613a`.
    :::

That's it!

Account C has now consumed the note and there should be new assets in the account:

```sh
miden-client account --show <account-ID>
```

## Clear state

To repeat the exercise with a fresh client, follow the [client setup](./create-account-use-faucet.md#configure-the-miden-client) in a new directory. Keep your existing database and keys. See [configuration management](../cli/cli-config.md#clear-command) before discarding a disposable setup.
