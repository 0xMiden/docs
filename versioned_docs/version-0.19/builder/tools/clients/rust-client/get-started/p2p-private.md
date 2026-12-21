---
title: Private peer-to-peer transfer
sidebar_position: 3
---

In this section, we show you how to make private transactions and send funds to another account using the Miden client.

:::info Important: Prerequisite steps

- You should have already followed the [prerequisite steps](index.md#prerequisites) and [create account](create-account-use-faucet) documents.
- You should _not_ have reset the state of your local client.
  :::

## Create a second account

:::tip
Remember to use the [Miden client documentation](../cli/index.md) for clarifications.
:::

1. Create a second account to send funds with. Previously, we created a wallet account (`Account A`). Now, create another wallet (`Account B`) using the following command:

   ```sh
   miden-client new-wallet
   ```

2. List and view the newly created accounts with the following command:

   ```sh
   miden-client account -l
   ```

3. You should see two accounts:

  <!-- ![Result of listing miden accounts](../img/get-started/two-accounts.png) -->

## Transfer assets between accounts

1. Now we can transfer some of the tokens we received from the faucet to our second `Account B`.

   To do this, run:

   ```sh
   miden-client transfer --sender <regular-account-id-A> --target <regular-account-id-B> --asset 50::<faucet-account-id> --note-type private
   ```

   :::note
   Use the [issuer of the received asset](./create-account-use-faucet.md#view-confirmations) for `<faucet-account-id>`. With a faucet ID, `50` means 50 base units (0.000050 USDCx on Testnet).
   :::

   This generates a private Pay-to-ID (`P2ID`) note containing `50` base units, transferred from one account to the other.

2. After the transfer is included in a block, sync the accounts.

   ```sh
   miden-client sync
   ```

3. Get the second note id.

   ```sh
   miden-client notes
   ```

4. Have the second account consume the note.

   ```sh
   miden-client consume-notes --account <regular-account-ID-B> <input-note-id>
   ```

   :::tip
   It's possible to use a short version of the note id: 7 characters after the `0x` is sufficient, e.g. `0x6ae613a`.
   :::

   You should now see both accounts containing faucet assets with amounts transferred from `Account A` to `Account B`.

5. Check the second account:

   ```sh
   miden-client account --show <regular-account-ID-B>
   ```

   <!-- ![Result of listing miden accounts](../img/get-started/account-b.png) -->

6. Check the original account:

   ```sh
   miden-client account --show <regular-account-ID-A>
   ```

   <!-- ![Result of listing miden accounts](../img/get-started/account-a.png) -->

Wanna do more? [Sending public notes](p2p-public)

## Using the note transport network

If another user owns Account B, both clients must configure the same Note Transport service. Ask the recipient to run `miden-client account --show <regular-account-ID-B>` and share the Bech32 value in the `Address` row. The service can read the private note details.

Create the private note as in step 1 above. Wait for the sender's transaction to be included in a block, then sync **on the sender's client** to obtain the inclusion proof.

```sh
miden-client sync
miden-client notes --list
```

Use the committed output note's ID and the recipient's address to send the note.

```sh
miden-client notes --send <note-id> <address-B>
```

On the recipient's client, sync to fetch notes for tracked tags. To fetch from Note Transport explicitly, run `miden-client notes --fetch`.

```sh
miden-client sync
miden-client notes --list
```

The note will then be available to be consumed.

:::note

The client will fetch notes for tracked note tags.
By default, note tags are derived from the recipient's account ID. However these can also be random to increase privacy.
In this case, to track a specific tag, run `miden-client tags --add <tag>`.

:::

## Congratulations!

You have successfully configured and used the Miden client to interact with a Miden rollup and faucet.

You have performed basic Miden rollup operations like submitting proofs of transactions, generating and consuming notes.

For more information on the Miden client, refer to the [Miden client documentation](../../index.md).

## Clear data

To repeat the exercise with a fresh client, follow the [client setup](./create-account-use-faucet.md#configure-the-miden-client) in a new directory. Keep your existing database and keys. See [configuration management](../cli/cli-config.md#clear-command) before discarding a disposable setup.
