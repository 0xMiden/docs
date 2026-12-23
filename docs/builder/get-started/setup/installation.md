---
sidebar_position: 1
title: Installation
description: Set up a Rust host for MASM contracts, the Miden CLI or a TypeScript client.
---

Choose the tools for your path. For the [MASM counter](../your-first-smart-contract/index.md), install Rust with rustup and go to [Rust Project](#rust-project). The host assembles and tests both contracts locally. Install the CLI for wallet commands and Node.js for the TypeScript examples.

## Prerequisites

### Install Rust

The counter uses Rust for the native assembler, client and tests. Install rustup if you need it.

```bash title=">_ Terminal"
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
```

Reload your PATH environment variable:

```bash title=">_ Terminal"
. "$HOME/.cargo/env"
```

Install and check the version pinned in the counter workspace.

```bash title=">_ Terminal"
rustup toolchain install 1.100.1 --profile minimal --component rustfmt,clippy
rustc +1.100.1 --version
```

<details>
<summary>Expected output</summary>

```text
rustc 1.100.1 (...)  # host toolchain for the Rust client
```

</details>

### Install Node.js & Yarn

For TypeScript development with the Miden Web Client, use Node.js 20.19+ or 22.12+ with npm or Yarn.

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

**Install Yarn Classic (optional):**

```bash title=">_ Terminal"
# Install Yarn globally via npm
npm install -g yarn
```

**Verify installations:**

```bash title=">_ Terminal"
node --version
npm --version
```

<details>
<summary>Expected output</summary>

```text
v20.20.2
10.8.2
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

Use the `testnet` alias to follow the public network.

```bash title=">_ Terminal"
midenup install testnet
```

### Verify Installation

```bash title=">_ Terminal"
miden +testnet client --version
```

<details>
<summary>Expected output</summary>

```text
miden-client 0.19.0
```

</details>

If you see a 0.18 client, [update the Testnet toolchain](../../migration/01-imports-dependencies.md#check-the-testnet-cli).

`+testnet` selects the toolchain. The client's `--network` option selects the network to connect to. For the Quick Start, [start a local network](../../tools/clients/local-node-testing.md#start-a-local-node) with Docker Compose 2.34.0 or newer. It supplies the test tokens used in the examples. To connect to public Testnet instead, use a [separate client directory](../../tools/network.md#set-up-testnet-explicitly).

### Troubleshooting

**"miden: command not found"**

Ensure `$CARGO_HOME/bin` (typically `~/.cargo/bin/`) is in your PATH. This should already be configured if you installed Rust via rustup. Verify with:

```bash title=">_ Terminal"
echo $PATH | tr ':' '\n' | grep cargo
```

**"config error: missing field" when running client commands**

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
miden +testnet client init --local --network <NETWORK>
```

For a global configuration, move the corresponding global
`miden-client.toml` aside and omit `--local`. Review the regenerated store and
keystore paths before making transactions, especially if the previous file used
custom paths.

Regenerating this file does not migrate an older database or make state from one
network usable on another. If the v0.18 client reports `unexpected end of file`
when opening a v0.17 SQLite store, check the [cached RPC limits](versioned_docs/version-0.18/builder/migration/07-client-changes.md#quick-fix-for-the-sqlite-store)
on a backup copy. The repair applies only to the old 16-byte entry.

Do not use `miden +testnet client clear-config` for migration or configuration switching.
It recursively removes the entire local `.miden/` directory, including the
store and private keys; when no local `.miden/` directory exists, it falls back
to removing the global directory. Its confirmation prompt does not enumerate
that state. Use it only for confirmed disposable client state after preserving
anything you need.

## Set Up a Project

Choose Rust or TypeScript for the client examples. Use the Rust workspace to assemble the MASM contracts.

### Rust Project

Clone the [counter template](https://github.com/0xMiden/project-template/tree/992b19fac4ac0b27874e8dad2be6d0eb8eec5a69) and select the revision used in this guide. It includes the MASM account and note, the Rust host and the tests.

```bash title=">_ Terminal"
git clone https://github.com/0xMiden/project-template.git counter-project
cd counter-project
git switch --detach 992b19fac4ac0b27874e8dad2be6d0eb8eec5a69
```

From `counter-project/`, check the host and assemble both packages.

```bash title=">_ Terminal"
rustc --version
cargo run --release --locked --bin assemble
```

Rustup selects Rust 1.100.1 from `rust-toolchain.toml`. The workspace lockfile pins the v0.19 client and the MASM assembler. The packages in `contracts/target/` come from the two `.masm` files. Continue to [Create Your Project](../your-first-smart-contract/create.md) to explore the code.

For the other Rust examples, add binaries under `integration/src/bin/` and run `cargo run --bin <name> --release --locked` from the workspace. Keep a clean copy of the workspace for the counter if you change dependencies for another example.

### TypeScript Project

The TypeScript examples use the [`@miden-sdk/miden-sdk`](https://www.npmjs.com/package/@miden-sdk/miden-sdk) package and its `MidenClient` API. The Miden plugin loads the SDK's WebAssembly and worker files in Vite 5 through 8.

Use the same package manager to create the project, install both packages, and run the dev server.

**npm**

```bash title=">_ Terminal"
npm create vite@latest miden-app -- --template vanilla-ts
cd miden-app
npm install @miden-sdk/miden-sdk@0.19.1
npm install -D @miden-sdk/vite-plugin@0.19.1
```

**Yarn**

Run `yarn create vite miden-app --template vanilla-ts` with Yarn Classic or `yarn dlx create-vite@latest miden-app --template vanilla-ts` with Yarn 2+. Then `cd miden-app`. If Yarn uses Plug'n'Play, run `yarn config set nodeLinker node-modules` before installing the packages so TypeScript 7 can resolve Vite's types.

```bash title=">_ Terminal"
yarn add @miden-sdk/miden-sdk@0.19.1
yarn add -D @miden-sdk/vite-plugin@0.19.1
```

**pnpm**

```bash title=">_ Terminal"
pnpm create vite@latest miden-app --template vanilla-ts
cd miden-app
pnpm add @miden-sdk/miden-sdk@0.19.1
pnpm add -D @miden-sdk/vite-plugin@0.19.1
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
# or
yarn dev
# or
pnpm dev
```

The SDK initialises WebAssembly on first use; open the Vite dev server URL in your browser and watch the devtools console for output.

---
