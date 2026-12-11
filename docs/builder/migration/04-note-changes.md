---
sidebar_position: 4
title: "Note Changes"
description: "Migrate a private note transport to bounded pagination and understand how tag changes affect delivery."
---

# Note changes

An app that uses the built-in note transport can keep calling its normal sync method. If you implement a relay or wrap `NoteTransportClient`, v0.18 changes how you page through private notes.

## Replace the unbounded fetch

V0.17 offered `fetch_notes` and a page method with a concrete cursor. V0.18 removes `fetch_notes`. Implement `fetch_notes_page(tags, cursor, sync_to)`. Both cursor arguments are optional. The fields `nonce` (service database) and `sequence` (position) replace the cursor's `init`, `from_parts` and `parts` helpers.

```rust title="v0.18 pagination"
let mut cursor = saved_cursor;
let mut bound = None;
let completed_cursor = loop {
    let page = transport.fetch_notes_page(tags, cursor, bound).await?;
    // Process page.notes durably before advancing the saved cursor.
    if !page.has_more {
        break page.sync_to;
    }
    cursor = Some(page.cursor);
    bound.get_or_insert(page.sync_to);
};
```

Send `None` as the bound on the first request. Use the returned `sync_to` on every following page so notes arriving during this sync wait for the next one. On the final page use `page.sync_to` as the completed position for those tags, even if the page is empty. A missing cursor, or one from another service database, starts at the first retained note. [Tagged transport trait and page type](https://github.com/0xMiden/rust-sdk/blob/v0.18.2/crates/rust-client/src/note_transport/mod.rs)

## Preserve the cursor when tags change

The client stores the cursor and covered tags together under `NOTE_TRANSPORT_SYNC_STATE_KEY`. It imports v0.17 per-tag cursors from `NOTE_TRANSPORT_CURSORS_KEY` using the lowest position. Keep this state when migrating a store. Adding a tag backfills its history from the first retained note without replaying that history for the existing tags.

In v0.18.2, a note matched only by a subscription or an expected note is kept if a tracked account can consume it. If your application deliberately monitors a tag even for non-consumable notes, register it explicitly. The Web SDK exposes `client.tags.add(tag)`. [Rust client v0.18.0](https://github.com/0xMiden/rust-sdk/releases/tag/v0.18.0) · [Rust client v0.18.2](https://github.com/0xMiden/rust-sdk/releases/tag/v0.18.2)
