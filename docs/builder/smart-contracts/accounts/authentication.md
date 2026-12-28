---
title: "Authentication"
sidebar_position: 6
description: "Authentication component pattern and nonce management for Miden accounts."
---

# Authentication

A proof establishes that a transaction followed the account's code. That code must also say **who can authorize the result**. A wallet typically requires an owner's signature. A [network account](./network-accounts.md) can restrict the scripts it accepts. An account with unrestricted authentication lets anyone exercise its exposed procedures.

Each account has exactly one `@auth_script` procedure. The kernel invokes it after the input notes and [transaction script](../transactions/transaction-scripts.md) have run. It receives a four-element authentication argument word. Returning normally accepts the transition, subject to the kernel's final checks. A failed assertion rejects it. A note or transaction script must never call the authentication entry point itself.

## How authentication works

The standard `AuthSingleSig` component stores an `Approver` in two named value slots.

| Slot | Initial contents used for authentication |
| --- | --- |
| `miden::standards::auth::singlesig::pub_key` | Owner's public-key commitment |
| `miden::standards::auth::singlesig::scheme` | `[scheme_id, 0, 0, 0]`, with `1` for ECDSA K256 Keccak or `2` for Falcon-512 Poseidon2 |

The component uses the **initial** values. A key written during this transaction cannot authorize the change that installed it.

1. `auth_tx` loads fee conversion information from the authentication arguments and reads the initial scheme ID.
2. It estimates the remaining authentication work and pays the [transaction fee](../transactions/fees.md). For a nonzero fee, this withdraws assets from the vault and creates a public `TX_FEE` note.
3. It reads the initial public-key commitment and calls `signature::authenticate_transaction`. That helper increments the nonce once and puts the final nonce in the first of six user parameters. It sets the other five to zero.
4. The helper builds a summary covering the account delta, input and output notes, reference block, expiration and user parameters. Paying first includes the fee withdrawal and fee note in the signed result.
5. The host supplies the signature through the [advice provider](../transactions/advice-provider.md). The component [verifies it](./cryptography.md) using the stored scheme. Failure stops execution.

## Attaching `AuthSingleSig` to an account

Use the native Rust client to create the account. Start with a fresh random 32-byte `seed`.

```rust
use miden_client::{
    account::{AccountBuilder, AccountType, component::BasicWallet},
    auth::{Approver, AuthSchemeId, AuthSecretKey, AuthSingleSig},
};

let secret_key = AuthSecretKey::new_falcon512_poseidon2();
let public_key = secret_key.public_key().to_commitment();

let account = AccountBuilder::new(seed)
    .account_type(AccountType::Public)
    .with_component(AuthSingleSig::new(Approver::new(
        public_key,
        AuthSchemeId::Falcon512Poseidon2,
    )))
    .with_component(BasicWallet)
    .build()?;
```

`AccountBuilder` recognizes the authentication component by its `@auth_script` procedure. The client re-exports the protocol's `AuthScheme` enum as `AuthSchemeId`. Store the generated secret key in your client's keystore and register it for the account before signing. A public-key commitment alone cannot sign a transaction.

For a signature threshold, use `AuthMultisig`. It increments the nonce and records approved transaction summaries to prevent replay. Its authentication arguments include a bound block and a fresh proposal salt.

## Writing a custom auth component

Suppose an account should authorize at most **one output note before fee payment**, even with a valid signature. Put that rule in authentication so it covers outputs created by both notes and transaction scripts. Mark the entry point with `@auth_script` alone. Reserve `@account_procedure` for ordinary calls.

This component fixes the scheme to Falcon-512 Poseidon2 and delegates fee payment, nonce handling and signature verification to the standard procedures.

```masm title="limited_auth.masm"
use miden::protocol::native_account
use miden::protocol::tx
use miden::standards::auth::signature
use miden::standards::fee

const KEY = word("demo::limited_auth::pub_key")
const FALCON = 2

# [AUTH_ARGS, pad(12)] -> [pad(16)]
@auth_script
pub proc auth_tx(auth_args: word)
    exec.tx::get_num_output_notes
    u32lte.1 assert.err="at most one output before fees"

    exec.fee::load_conversion_info
    # [CONVERSION_INFO, ...]
    exec.tx::get_reference_block_number movdn.4
    push.FALCON exec.signature::estimate_authentication_cycles
    # [num_extra_cycles, CONVERSION_INFO, reference_block, ...]
    exec.fee::pay_fee drop

    push.FALCON
    push.KEY[0..2] exec.native_account::get_initial_item
    # [PK_COMM, scheme_id, ...]
    exec.signature::authenticate_transaction
end
```

The check counts all outputs present on entry. `pay_fee` can add sponsorship and fee notes afterwards. Its return value is the total sponsored amount, which this policy discards. Moving the count check after payment would change the policy.

Assemble the component on the host. Given the Falcon `public_key` commitment from the Rust example above and `limited_auth.masm` next to the Rust source, create its initial slot as follows.

```rust
use miden_protocol::account::{
    AccountComponent, StorageSlot, StorageSlotName, component::AccountComponentMetadata,
};
use miden_standards::code_builder::CodeBuilder;

let code = CodeBuilder::default()
    .compile_component_code("demo::limited_auth", include_str!("limited_auth.masm"))?;
let auth = AccountComponent::new(
    code,
    vec![StorageSlot::with_value(
        StorageSlotName::new("demo::limited_auth::pub_key")?,
        public_key.into(),
    )],
    AccountComponentMetadata::new("LimitedAuth"),
)?;
```

Use `.with_component(auth)` in place of `.with_component(AuthSingleSig::new(...))` and keep `BasicWallet`. The builder rejects an account with both authentication components because it requires exactly one authentication procedure. Review all other components for ways to overwrite the key or replace the account code.

With empty authentication arguments, `load_conversion_info` returns the zero word. This works when the transaction fee is zero. For a nonzero fee, `pay_fee` requires the native asset's `1/1` conversion information. Supply the commitment in `AUTH_ARGS` and its preimage in the advice map.

Given a funded [MockChain](../masm/testing-mockchain.md) account, its Falcon `secret_key` and a transaction `script`, the Quick Start project can use the client's re-export of `BasicAuthenticator`. In the standalone MASM examples, import it from `miden_tx::auth` instead.

```rust
use miden_client::auth::BasicAuthenticator;
use miden_protocol::Word;
use miden_standards::account::auth::{FeeConversionInfo, commit_fee_conversion_info};

let (args, preimage) = commit_fee_conversion_info(
    FeeConversionInfo::one_to_one(chain.fee_faucet_id()),
    Word::empty(),
);
let tx = chain.build_transaction(account.id())
    .authenticator(Some(BasicAuthenticator::new(&[secret_key])))
    .tx_script(script)
    .auth_args(args)
    .add_advice_map_entry(args, preimage)
    .build()?;
let executed = tx.execute().await?;
```

The helper returns the commitment and the advice value in the order `load_conversion_info` expects. An empty salt here is for this single-signer example. See [Multisig and custom authentication](../transactions/fees.md#multisig-and-custom-authentication) for other argument layouts.

Test a signed transaction with one ordinary output and a positive base fee. It should produce that output and the fee note. With two ordinary outputs, expect `at most one output before fees`. With no signature supplied and no authenticator, expect `MissingAuthenticator`. Neither failure commits a vault or nonce change.

## Nonce management

Only the authentication procedure may increment the native account's nonce. The kernel rejects a second increment. A transaction that changes storage, vault or code must increment the nonce, and an account-creating transaction must finish with a nonzero nonce.

`signature::authenticate_transaction` already calls `native_account::incr_nonce`. Adding a second call to the example fails with `account nonce can only be incremented once`. The standard single-signature flow increments even for a transaction that otherwise leaves the account unchanged.

The increment returns the final nonce. Binding it into the signed summary prevents reuse of an old authorization against the next account state. A custom flow that builds its own summary must perform the increment before computing a nonempty account delta and bind the new nonce into the message it verifies.

## Related

- [Cryptography](./cryptography.md) covers the verification and hashing interfaces.
- [Advice Provider](../transactions/advice-provider.md) explains how to pass auxiliary data.
- [Patterns](../patterns.md) covers additional restrictions on individual procedures.
