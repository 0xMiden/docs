---
sidebar_position: 1
title: Installation
description: Get started with Miden development by installing Miden tools using the `midenup` toolchain.
---

This guide walks you through installing the Miden development tools using the `midenup` toolchain manager.

## Prerequisites

### Install Rust

Miden development requires Rust. Install it using rustup:

```bash title=">_ Terminal"
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
```

Reload your PATH environment variable:

```bash title=">_ Terminal"
. "$HOME/.cargo/env"
```

Verify the installation:

```bash title=">_ Terminal"
rustc --version
```

<details>
<summary>Expected output</summary>

```text
rustc 1.99.0 (...)  # or newer to build the compiler from source
```

</details>

### Install Node.js & Yarn

For TypeScript development with the Miden Web Client, you'll need Node.js and Yarn.

**Install Node.js:**

On macOS with Homebrew:

```bash title=">_ macOS"
brew install node
```

On Ubuntu/Debian:

```bash title=">_ Ubuntu/Debian"
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt-get install -y nodejs
```

On Windows, use the Node.js installer from nodejs.org.

**Install Yarn:**

```bash title=">_ Terminal"
# Install Yarn globally via npm
npm install -g yarn
```

**Verify installations:**

```bash title=">_ Terminal"
node --version && yarn --version
```

<details>
<summary>Expected output</summary>

```text
v22.x.x  # or higher
1.22.x   # or higher
```

</details>

### Install Miden CLI

**Install midenup**

Use midenup 1.3.0 or later to read the [channel manifest](https://0xmiden.github.io/midenup/v3/manifest.json).

```bash title=">_ Terminal"
cargo install midenup
```

:::info
To install from source instead, name the package explicitly — the repository contains more than one binary: `cargo install --git https://github.com/0xMiden/midenup.git midenup`
:::

**Initialize midenup**

```bash title=">_ Terminal"
midenup init
```

This creates the `$MIDENUP_HOME` directory and sets up the `miden` command by creating a symlink in your Cargo bin directory (`$CARGO_HOME/bin/`, typically `~/.cargo/bin/`). Since Rust users already have this directory in their PATH, no additional PATH configuration is needed.

Verify it works:

```bash title=">_ Terminal"
which miden
```

<details>
<summary>Expected output</summary>

```text
/Users/<USERNAME>/.cargo/bin/miden    # macOS
/home/<USERNAME>/.cargo/bin/miden     # Linux
```

</details>

**Install Miden Toolchain**

Install the toolchain and make it the default. The examples use a [local network](../../tools/clients/local-node-testing.md) with Docker Compose 2.34.0 or newer. For public Testnet, check [client compatibility](../../tools/network.md#network-availability) first.

```bash title=">_ Terminal"
midenup install 0.18.0 --component node
midenup override 0.18.0
miden node up
```

### Verify Installation

Check that everything is working correctly:

```bash title=">_ Terminal"
midenup show active-toolchain
miden client --version
```

<details>
<summary>Expected output</summary>

```text
0.18.0
miden-client 0.18.2
```

</details>

### Troubleshooting

**"miden: command not found"**

Ensure `$CARGO_HOME/bin` (typically `~/.cargo/bin/`) is in your PATH. This should already be configured if you installed Rust via rustup. Verify with:

```bash title=">_ Terminal"
echo $PATH | tr ':' '\n' | grep cargo
```

**"config error: missing field" when running `miden client` commands**

If a previous `miden-client.toml` is incompatible with the current client, move
only that file aside and re-initialize the same scope and network. The CLI loads
`./.miden/miden-client.toml` from the current directory first, then falls back to
the global configuration (`$MIDEN_CLIENT_HOME/miden-client.toml` when that
variable is set, otherwise `~/.miden/miden-client.toml`).

For example, to regenerate a local configuration without deleting its database
or keys, replace `<NETWORK>` with that configuration's network. Keep any existing
backup rather than overwriting it:

```bash title=">_ Terminal"
mv -i .miden/miden-client.toml .miden/miden-client.toml.previous
miden client init --local --network <NETWORK>
```

For a global configuration, move the corresponding global
`miden-client.toml` aside and omit `--local`. Review the regenerated store and
keystore paths before making transactions, especially if the previous file used
custom paths.

Regenerating this file does not migrate an older database or make state from one
network usable on another. If the v0.18 client reports `unexpected end of file`
when opening a v0.17 SQLite store, check the [cached RPC limits](versioned_docs/version-0.18/builder/migration/07-client-changes.md#quick-fix-for-the-sqlite-store)
on a backup copy. The repair applies only to the old 16-byte entry.

Do not use `miden client clear-config` for migration or configuration switching.
It recursively removes the entire local `.miden/` directory, including the
store and private keys; when no local `.miden/` directory exists, it falls back
to removing the global directory. Its confirmation prompt does not enumerate
that state. Use it only for confirmed disposable client state after preserving
anything you need.

## Set Up a Project

The Quick Start guides let you follow along in either Rust or TypeScript. Scaffold whichever language you prefer — the two tabs in every later code example map 1:1 to the files below.

### Rust Project

The [Rust compiler](../../migration/10-rust-sdk-compiler.md) and guest SDK use a separate toolchain. Use the compiler channel to create the project. The generated `miden-toolchain.toml` selects it for `miden build`.

```bash title=">_ Terminal"
midenup install 0.17.0
miden +0.17.0 new my-test-project
cd my-test-project
```

If successful, you'll see a new directory with Miden project files. The generated `rust-toolchain.toml` selects the Rust toolchain and components required by the project.

In `integration/Cargo.toml`, replace the five Miden entries under `[dependencies]` and add `hex` for reading funding notes. Keep the other dependencies in this file unchanged.

```toml title="integration/Cargo.toml"
miden-client = { version = "0.18.2", features = ["tonic"] }
miden-client-sqlite-store = "0.18.2"
miden-standards = { version = "0.18", features = ["testing"] }
miden-testing = "0.18"
miden-mast-package = { version = "0.36", default-features = false }
hex = "0.4"
```

For each Rust code example in the following pages, add a new binary under
`integration/src/bin/` and run it with `cargo run --bin <name> --release`.

### TypeScript Project

The TypeScript examples use the [`@miden-sdk/miden-sdk`](https://www.npmjs.com/package/@miden-sdk/miden-sdk) package and its `MidenClient` API. The SDK ships WebAssembly that runs in the browser, so the simplest runnable setup is a minimal Vite project:

```bash title=">_ Terminal"
npm create vite@6 miden-app -- --template vanilla-ts
cd miden-app
npm install @miden-sdk/miden-sdk@0.18.2
```

The Miden plugin supports Vite 5 and 6. Install it to load the SDK's WebAssembly and worker files.

```bash title=">_ Terminal"
npm install -D @miden-sdk/vite-plugin@0.18.2
# or
yarn add -D @miden-sdk/vite-plugin@0.18.2
# or
pnpm add -D @miden-sdk/vite-plugin@0.18.2
```

The transaction examples use the multithreaded SDK (`/mt`) to speed up proving in the browser. Enable cross-origin isolation for its workers.

```ts title="vite.config.ts"
import { defineConfig } from "vite";
import { midenVitePlugin } from "@miden-sdk/vite-plugin";

export default defineConfig({
    plugins: [midenVitePlugin({ crossOriginIsolation: true })],
});
```

Open `src/main.ts` and replace its contents with a simple entry point that calls your demo:

```ts title="src/main.ts"
import { demo } from "./demo";

demo().catch(console.error);
```

For each TypeScript snippet in the following pages, save it as `src/demo.ts` (or another name imported from `main.ts`) and run:

```bash title=">_ Terminal"
npm run dev
```

The SDK initialises WebAssembly on first use; open the Vite dev server URL in your browser and watch the devtools console for output.

---
