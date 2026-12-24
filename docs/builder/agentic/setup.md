---
title: "Set up agentic-template"
sidebar_label: "Set up agentic-template"
description: "Prepare prerequisites, clone the workspace with its MASM and frontend submodules, and install dependencies."
---

# Set up agentic-template

Use the official full-stack workspace for this journey. Complete these steps before running release checks or asking your agent to use installed SDK guidance.

## Prerequisites

| Tool | What to prepare |
| --- | --- |
| Git, Bash, curl | Needed for the workspace and its installer |
| Node.js and npm | Install Node.js 24 with npm before setup |
| Rust/rustup | Host Rust `1.100.1`, selected by `project-template/rust-toolchain.toml`, builds the assembler, client and tests |
| Yarn Classic 1 | Use `1.22.22`. Setup can install Yarn Classic through npm if missing |
| Python 3.11+ | Install separately for the optional agent-tools context checker and the Python local-node runner |
| Docker with Compose | Needed later for the disposable local-node check; it is not started by setup |

See [Install Rust](../get-started/setup/installation.md#install-rust). Keep the host override, MASM manifests and lockfiles.

## Clone the workspace

From the directory where you keep projects:

```bash
git clone https://github.com/0xMiden/agentic-template
cd agentic-template
```

From the workspace root, select the revision for this guide and initialize its submodules. For an existing clone, start here.

```bash
git switch --detach db336928485db631860dbd1a604825ef70916461
git submodule update --init --recursive
```

Keep this shell at the workspace root for the rest of the journey. Leave `project-template` and `frontend-template` at the commits recorded by the workspace.

## Review and run setup

Inspect the installer before letting it change an existing development environment:

```bash
sed -n '1,240p' setup.sh
```

Then run it from the workspace root:

```bash
bash setup.sh
```

Setup can install Rust and Yarn Classic if missing. It checks the host version, installs frontend dependencies with the frozen lockfile, explicitly syncs SDK skills and assembles both MASM packages with `cargo run --release --locked --bin assemble`. Install Node and Python separately. Setup needs network access for uncached dependencies.

Wait for `setup.sh: complete`. Only then continue to [Check your setup](templates.md), where `doctor`, installed-tool checks, and package-context checks belong. A successful install or skill sync alone does not establish that your agent discovered the guides or that app tests passed.

## Other starting points (optional)

If you only need one part of the stack, use [project-template](https://github.com/0xMiden/project-template/tree/d179ff9589ba08427fa917d596c4216599731f60) for the MASM contracts and Rust host or [frontend-template](https://github.com/0xMiden/frontend-template/tree/3f884bc95dffb9db005b9c130d710848f37e30ed) for the browser app. Follow the setup instructions in that repository. The journey scripts in this guide belong to agentic-template.

For an existing app, [add selected agent skills](tools.md) without replacing its source or project instructions.
