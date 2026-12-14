---
sidebar_position: 4
title: "Note Changes"
description: "Migrate a private note transport to bounded pagination and understand how tag changes affect delivery."
---

# Note changes

## Check private delivery separately

If you use the built-in transport, keep your usual sync call. It can finish a chain sync even when note delivery fails. To diagnose a missing private note, check that the client has a transport endpoint and call the transport directly.

| Operation | Rust | Web SDK |
| --- | --- | --- |
| Combined sync | `client.sync_state().await?` | `await client.sync()` |
| Only the chain | `client.sync_chain().await?` | `await client.syncChain()` |
| Only private note transport | `client.sync_note_transport().await?` | `await client.syncNoteTransport()` |

In Rust, `client.is_note_transport_enabled()` must be true. A disabled transport returns an empty result. For a local network, [enable the service and configure its endpoint](./01-imports-dependencies.md#run-a-local-network).

## Update a custom transport

If you implement `NoteTransportClient`, replace `fetch_notes` with `fetch_notes_page`. The trait no longer provides a default implementation. The first call for a new set of tags changes as follows.

```rust title="v0.17"
let cursor = NoteTransportCursor::init();
let page = transport.fetch_notes_page(tags, cursor).await?;
```

```rust title="v0.18"
let page = transport.fetch_notes_page(tags, None, None).await?;
```

For a resumed sync, pass the saved `Option<NoteTransportCursor>` as the second argument. The third argument sets the inclusive upper bound. Keep the first page's `sync_to` fixed so notes arriving during this sync wait for the next one.

1. Validate the returned tags and cursor before saving the notes. Reject a changed bound or a page that reports `has_more` without advancing. Store notes by ID so a retry can safely repeat a page.
2. While `page.has_more` is true, request the next page with `fetch_notes_page(tags, Some(page.cursor), Some(bound))`, where `bound` is the first page's `sync_to`.
3. Once every tag has reached the bound, save **the bound** with the covered tags, even if the last page was empty. The last matching note can be earlier than the bound.

The cursor now exposes `nonce` (the service database) and `sequence` (the position). They replace `from_parts` and `parts`. `Store::get_note_transport_cursor` now returns an optional cursor. A missing cursor or a changed database nonce starts a read at the first retained note. See the [client's page validation and cursor handling](https://github.com/0xMiden/rust-sdk/blob/v0.18.2/crates/rust-client/src/note_transport/mod.rs).

## Preserve the cursor when tags change

The client stores the cursor and covered tags together under `NOTE_TRANSPORT_SYNC_STATE_KEY`. It imports v0.17 per-tag cursors from `NOTE_TRANSPORT_CURSORS_KEY` using the lowest position when they share a database nonce. Keep this state when migrating a store. Adding a tag backfills its history from the first retained note without replaying that history for the existing tags.

In v0.18.2, a note matched only by a subscription or an expected note is kept if a tracked account can consume it. If your application deliberately monitors a tag even for non-consumable notes, register it explicitly. The Web SDK exposes `client.tags.add(tag)`. [Rust client v0.18.0](https://github.com/0xMiden/rust-sdk/releases/tag/v0.18.0) · [Rust client v0.18.2](https://github.com/0xMiden/rust-sdk/releases/tag/v0.18.2)
