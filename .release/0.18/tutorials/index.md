---
title: Tutorials
sidebar_position: 0
pagination_prev: null
---

# Tutorials

Run the v0.18 examples on your machine. A v0.18 client [cannot sync with public Testnet](../tools/network.md#network-availability).

## Pick a path

<CardGrid cols={3}>
  <Card title="Miden node setup" href="./miden_node_setup" eyebrow="Local network">
    Start a local node and choose a fresh client store.
  </Card>
  <Card title="Rust" href="./recipes/rust/" eyebrow="Client">
    Run the Rust client smoke test against your node.
  </Card>
  <Card title="Web and React" href="./recipes/web/" eyebrow="TypeScript">
    Connect a browser client or React app to the local network.
  </Card>
</CardGrid>

To run a contract without starting a node, build [your first MASM project](../smart-contracts/masm/first-project.md).

## Development helpers

- [Testing with MockChain](./helpers/testing.md)
- [Debugging](./helpers/debugging.md)
- [Common pitfalls](./helpers/pitfalls.md)

## v0.17 archive

The [Rust recipes](./recipes/rust/index.md#running-the-v017-examples), [Web recipes](./recipes/web/index.md#v017-archive) and [Miden Bank tutorial](./miden-bank/index.md) use the earlier toolchain or public network. Use them for reference when reading v0.17 code.
