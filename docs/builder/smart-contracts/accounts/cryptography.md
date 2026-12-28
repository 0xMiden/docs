---
title: "Cryptography"
sidebar_position: 5
description: "Falcon-512 Poseidon2 signature verification and hashing primitives in Miden contracts."
---

# Cryptography

For an account that requires a single signature, attach [`AuthSingleSig`](./authentication.md#attaching-authsinglesig-to-an-account). It handles the transaction summary, fee, nonce and signature request. The following MASM helpers show the standard interfaces for verifying a message or computing a digest. The examples use the core library shipped with VM 0.36.7.

## Falcon-512 Poseidon2 verification

The host event and the verifier take the **same two words in opposite orders**. This helper expects the message digest on top of the public-key commitment.

```masm
use {AUTH_REQUEST_EVENT} from miden::protocol::auth
use miden::core::crypto::dsa::falcon512_poseidon2

# [MESSAGE, PK_COMM] -> []
proc verify_message(message: word, pk_comm: word)
    emit.AUTH_REQUEST_EVENT
    # Operand stack: [MESSAGE, PK_COMM]
    # Advice stack:  [SIGNATURE]
    swapw
    exec.falcon512_poseidon2::verify
end
```

| Argument | Meaning |
| --- | --- |
| `MESSAGE` | One word containing the digest the application expects the signer to authorize |
| `PK_COMM` | One word containing the Poseidon2 commitment to the expected Falcon public key |

The event asks the transaction host to supply the signature on the [advice stack](../transactions/advice-provider.md). `swapw` puts `[PK_COMM, MESSAGE]` on the operand stack. The verifier consumes its inputs and returns no flag. An invalid signature stops execution.

Use a trusted key commitment, for example from the account's initial storage. Accepting both the message and the key from a caller would only establish that the caller supplied a matching pair.

### Where does the signature come from?

The standard host can request a **new** signature from its authenticator only during account authentication and for a valid transaction summary. A note or transaction script can verify a signature supplied before execution. In a MockChain test, given a test `secret_key`, the expected `message` word and a script that calls the helper with the digest and key commitment, supply the matching signature.

```rust
let pk = secret_key.public_key().to_commitment();
let signature = secret_key.sign(message);
let tx = chain.build_transaction(account.id())
    .tx_script(script)
    .add_signature(pk, message, signature)
    .build()?;
tx.execute().await?;
```

This checks a message signature. The account still runs its own authentication procedure. If the signature was made over a different message, verification fails.

The verifier alone accepts the same valid message and signature again. To prevent reuse in a later transaction, bind the message to the intended account and nonce, check both against the transaction and ensure authentication advances the nonce. The nonce cannot distinguish two uses within the same transaction.

## Hashing

### Hash a sequence of words

Use `poseidon2::hash_words` for word-aligned data in memory. For example, hash a commitment, a nonce word and an extra data word in that order.

```masm
use miden::core::crypto::hashes::poseidon2

# [COMMITMENT, NONCE_WORD, EXTRA] -> [DIGEST]
@locals(12)
proc hash_record(commitment: word, nonce_word: word, extra: word) -> word
    loc_storew_le.0 dropw
    loc_storew_le.4 dropw
    loc_storew_le.8 dropw
    locaddr.0 add.12 locaddr.0
    # [start_addr, end_addr]
    exec.poseidon2::hash_words
end
```

Each word occupies four element addresses. The stores preserve element order and leave the stored word on the stack, so each needs a `dropw`. The two addresses delimit twelve elements, with the end address excluded. This application record has a different layout from the standard transaction summary.

### Hash 32 bytes

The fixed-size BLAKE3 and SHA-256 procedures each consume eight `u32` elements and return eight `u32` elements. For a message containing the bytes `00 01 02 … 1f`, pack each group of four bytes according to the selected interface. Put the first group on top.

```masm
use miden::core::crypto::hashes::blake3
use miden::core::crypto::hashes::sha256

# Bytes 00..1f as eight little-endian u32s.
# [] -> [d0, d1, d2, d3, d4, d5, d6, d7]
proc blake3_example
    push.0x1f1e1d1c.0x1b1a1918.0x17161514.0x13121110
    push.0x0f0e0d0c.0x0b0a0908.0x07060504.0x03020100
    exec.blake3::hash
end

# The same bytes as eight big-endian u32s.
# [] -> [d0, d1, d2, d3, d4, d5, d6, d7]
proc sha256_example
    push.0x1c1d1e1f.0x18191a1b.0x14151617.0x10111213
    push.0x0c0d0e0f.0x08090a0b.0x04050607.0x00010203
    exec.sha256::hash
end
```

The last scalar pushed becomes the first input element. To recover the 32 digest bytes, read the results from the top of the stack and unpack each `u32` in the same byte order used for that function's input.

## Related

- [Authentication](./authentication.md) explains what the standard signature covers.
- [Advice Provider](../transactions/advice-provider.md) explains how the host supplies auxiliary data.
