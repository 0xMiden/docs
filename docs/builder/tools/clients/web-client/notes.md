---
title: Notes
sidebar_position: 5
---

# Notes

Notes are the primary mechanism for transferring assets and data between accounts on Miden. This guide covers the `client.notes.*` surface: listing, lookup, import / export, private-note transport, and tags.

## List received notes

```typescript
import { MidenClient } from "@miden-sdk/miden-sdk";

const client = await MidenClient.create({ rpcUrl: "http://rpc.localhost", autoSync: true });

// All input notes
const all = await client.notes.list();

// Filter by status
const committed   = await client.notes.list({ status: "committed" });
const consumed    = await client.notes.list({ status: "consumed" });
const expected    = await client.notes.list({ status: "expected" });
const processing  = await client.notes.list({ status: "processing" });
const unverified  = await client.notes.list({ status: "unverified" });

// Filter by specific IDs
const specific = await client.notes.list({ ids: [noteId1, noteId2] });

for (const note of all) {
  console.log(note.id()?.toString());
}
```

Statuses:

- `"committed"` — the client has verified the inclusion proof. The note script can still prevent a particular account from consuming it.
- `"consumed"` — already spent. In the browser, results follow the consumption block and transaction order.
- `"expected"` — the client expects this note to arrive.
- `"processing"` — mid-consume.
- `"unverified"` — an inclusion proof is stored but has not yet been verified.

## Retrieve a single note

```typescript
const note = await client.notes.get("0xnote...");
if (note) {
  console.log(note.id()?.toString());
}
```

Returns `null` when the note isn't tracked locally.

## List sent notes (output notes)

```typescript
const sent = await client.notes.listSent();

// With status filter
const committedSent = await client.notes.listSent({ status: "committed" });
```

## List consumable notes for an account

```typescript
const records = await client.notes.listAvailable({ account: wallet });

for (const record of records) {
  console.log("Note:", record.id()?.toString());
}
```

Returns P2ID and P2IDE payments the account can claim at the last synced block. For other scripts or block-locked notes, use `client.notes.listConsumable({ account: wallet })`, which retains each record's `noteConsumability()` and `consumptionStatus().consumableAfterBlock()`.

## Import and export

```typescript
import { MidenClient, NoteExportFormat } from "@miden-sdk/miden-sdk";

const client = await MidenClient.create({ rpcUrl: "http://rpc.localhost", autoSync: true });

// Import from a previously exported NoteFile
const importedRef = await client.notes.import(noteFile);
console.log("Imported:", importedRef);

// Export — formats differ in completeness
const idOnly  = await client.notes.export("0xnote...", { format: NoteExportFormat.Id });
const full    = await client.notes.export("0xnote...", { format: NoteExportFormat.Full });
const details = await client.notes.export("0xnote...", { format: NoteExportFormat.Details });
```

`import()` returns a note ID as a hex string when the file includes one, or the details commitment for a `Details` file.

`export()` exports output notes created by this client. An imported input note is not an exportable output note; retain the original note file if you need to forward it.

`NoteExportFormat`:

- **`Id`** — just the note ID. A recipient can import it only for a public note.
- **`Full`** — complete note data plus inclusion proof. Requires the note to have an onchain inclusion proof.
- **`Details`** — assets and recipient plus a sync hint containing the tag and after-block number. Metadata and attachments are recovered from the chain.

## Note transport (private notes)

Private note details can be delivered through the Miden note transport service. Use the recipient’s account ID on the same network for `recipientId`. Setting `type: "private"` alone does not deliver the details. To relay an output note, keep `txId` and `note` from the [private send with `returnNote: true`](./transactions.md#send).

The standard client transport path sends note details in plaintext; end-to-end encryption is not implemented in that path. Private onchain visibility does not hide these details from the transport service.

```typescript
// Relay an arbitrary private note. You can also pass an input note ID or
// record tracked by this client.
await client.notes.sendPrivate({
  note: privateNote,
  to: recipientId,
  inclusionProof, // NoteInclusionProof for the committed note
});

// For an output note created by this client, wait for its transaction to
// commit, then sync so the SDK can read the stored inclusion proof.
await client.transactions.waitFor(txId.toHex());
await client.sync();
await client.notes.sendPrivateOutput({
  noteId: note.id().toString(),
  to: recipientId,
});

// On the client that tracks the recipient, fetch incrementally from the
// stored transport cursor.
await recipientClient.notes.fetchPrivate();
await recipientClient.syncChain(); // Resolve the note IDs and inclusion proofs.

// Now inspect the inbox
const notes = await recipientClient.notes.list();
console.log(`Tracked ${notes.length} notes`);
```

`sendPrivate()` requires an inclusion proof that the transport verifies; the recipient scans from the block it names. `sendPrivateOutput()` reads that proof from the stored output note and throws until the client has synced past its commitment. The client pages through notes up to the first page’s `sync_to` and saves its cursor. It backfills only newly tracked tags.

You need a note transport endpoint configured on the client — set `noteTransportUrl` in `ClientOptions`, or use a network factory (`createMainnet`, `createTestnet`, `createDevnet`) that preconfigures it.

## Tags

Tags are `u32` values that the sync process uses as a fuzzy filter to decide which notes to pull for your client. They come from three sources:

1. **Account tags** — registered for accounts you control. `client.accounts.importWatched()` skips this subscription.
2. **Note tags** — auto-registered for notes the client expects.
3. **User tags** — manually added via `client.tags.add()`. Matching notes are retained even if none of your accounts can consume them.

```typescript
await client.tags.add(12345);

const tags = await client.tags.list();
console.log("Tracked tags:", tags);

await client.tags.remove(12345);
```

Auto-generated tags (accounts, expected notes) cannot be removed — `remove()` only unregisters user-added tags. Use `NoteTag` helpers (exposed from the WASM module) to compute tag values from faucet IDs and account IDs.

## Next

- [Transactions](./transactions.md) — consume notes, send tokens, create output notes.
- [Compile](./compile.md) — author note scripts in MASM.
- [Sync and store](./sync.md) — the pipeline that feeds note state into your client.
