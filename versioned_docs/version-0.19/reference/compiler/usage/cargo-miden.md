---
title: As a Cargo extension
sidebar_position: 3
---

# Getting started with Cargo

As part of the Miden compiler toolchain, we provide a Cargo extension, `cargo-miden`, which provides
a template to spin up a new Miden project in Rust, and takes care of orchestrating `rustc` and
`midenc` to compile the Rust crate to a Miden package.

## Installation

:::warning

Currently, `midenc` (and as a result, `cargo-miden`), requires the nightly Rust toolchain, so
make sure you have it installed first:

```bash
rustup toolchain install nightly-2026-09-01
```

NOTE: You can also use the latest nightly, but the specific nightly shown here is known to
work.

:::

To install the extension:

```bash
cargo +nightly-2026-09-01 install cargo-miden --locked

```

This will take a minute to compile, but once complete, you can run `cargo help miden` or just
`cargo miden` to see the set of available commands and options.

To get help for a specific command, use `cargo miden help <command>` or `cargo miden <command> --help`.
For `build`, use `cargo miden build --help`: every argument of `cargo miden build` is forwarded to
`midenc`, so that is `midenc`'s own help, and it is the one that lists them.

## Creating a new project

Your first step will be to create a new Rust project set up for compiling to Miden:

```bash
cargo miden new foo --program
```

The `--program` flag creates a standalone program in `foo`. Omit it to create a workspace
with multiple components.

Templates are released independently of the compiler, so `cargo miden new`
fetches the newest compatible template bundle at run time and falls back to a
copy embedded in `cargo-miden` — you get template fixes without reinstalling,
and project creation still works with no network access.

Pass `--force-download` to require the released bundle and fail rather than
silently falling back, which is useful for confirming what a released template
actually produces:

```bash
cargo miden new foo --program --force-download
```

Pass `--template-path <dir>` to generate from templates on disk instead.

The program template creates a `#![no_std]` WebAssembly crate. It declares `miden-core`
in `miden-project.toml` and defines the program's `entrypoint` in `src/lib.rs`.

## Compiling to Miden package

Run these commands from the directory where you created `foo`.

```bash
cd foo
cargo miden build --release
```

This will emit the compiled artifacts to `target/miden/release/foo_foo.masp`, and print the path of
the compiled Miden package on success.

`cargo miden build` is a thin wrapper: every argument after `build` is passed to
[`midenc`](midenc.md) unchanged, so `cargo miden build <args>` compiles what `midenc <args>` would
in the same directory. Run `cargo miden build --help` to see the options — that help is `midenc`'s.

The project is located the same way too: the `miden-project.toml` in the current directory, or the
`Cargo.toml` there when no Miden manifest exists beside it, or the one `--manifest-path` names.
Logging is controlled by `MIDENC_TRACE`, the same variable `midenc` reads.

## Running a compiled Miden VM program

Use `miden-debug` to execute the compiled package. See [Debugging programs](../guides/debugger.md)
for installation and the input-file format.

```bash
miden-debug target/miden/release/foo_foo.masp --inputs some_inputs.toml
```

This opens the interactive debugger. For terminal commands, add `--repl`; for a non-interactive
run, use `--commands` with a debugger command file, as described in the guide. Run
`miden-debug --help` for the available options.

## Examples

Check out the [examples](https://github.com/0xMiden/compiler/tree/next/examples) for some `cargo-miden` project examples.
