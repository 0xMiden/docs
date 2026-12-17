---
sidebar_position: 4
title: "Note Changes"
description: "Handle absent Node.js note fields, consumed-note order and sent-note filters, and retry browser note delivery."
---

# Note changes

## Check optional values in Node.js

In v0.18.2, some native getters returned `null` where the TypeScript declarations specified `undefined`. Those getters now return `undefined` in Node.js, as in the browser. For a partial note, a test such as `record.nullifier() !== null` can pass even when the nullifier is absent.

```ts
import type { InputNoteRecord } from "@miden-sdk/miden-sdk";

function hasNullifier(record: InputNoteRecord) {
  return record.nullifier() !== undefined;
}
```

If you support both SDK versions, use `record.nullifier() != null` to exclude both values. Check similar comparisons for `metadata()`, `inclusionProof()` and optional `TransactionStatus` fields. Handle [missing keystore entries](./03-account-changes.md#handle-a-missing-key) separately.

## Check browser note queries

| Query | What changes |
| --- | --- |
| `notes.list({ status: "consumed" })` and `useNotes({ status: "consumed" })` | Results follow consumption order by block, then by transaction within the block. Keep selections by note ID if you previously used row positions. |
| `notes.listSent({ scriptRoots })` | The browser now returns matching sent notes. A note with an unknown recipient has no known script root and still cannot match. |
| IndexedDB unspent nullifiers | Expected and Unverified notes with a known nullifier now appear alongside committed and processing notes. Check the note state before treating it as spendable. |

If a note or its script fails to save, [IndexedDB in v0.19.1](https://github.com/0xMiden/web-sdk/blob/v0.19.1/crates/idxdb-store/src/ts/notes.ts) rolls back the entire batch of input notes. Retry the batch even if the failure occurred on the last note.

## Retry a private note delivery

After a failed `notes.sendPrivate` call, you can reuse the same `Note`, `Address` and `NoteInclusionProof` in the browser. The previous call could free those objects. Retry delivery of the committed note without resubmitting the transaction that created it.

The browser also keeps the [`NoteFile` or `AccountFile` passed to an import](https://github.com/0xMiden/web-sdk/releases/tag/v0.19.0) alive. You can reuse it in a second client. For a failed account import, [check whether the account is already tracked](./07-client-changes.md#browser-indexeddb) before retrying.
