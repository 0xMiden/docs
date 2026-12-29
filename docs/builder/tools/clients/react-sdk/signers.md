---
title: External signers
sidebar_position: 6
---

# External signers

The React SDK treats signing as a pluggable contract: `MidenProvider` accepts any `SignerContext` that exposes a `signCb` function, and hooks call into it whenever a transaction needs a signature. Prebuilt providers exist for the major wallet integrations; you can also build your own.

## Built-in signer providers

Para and Turnkey can create an account for the connected signer. Pass `importAccountId` to use an existing account with matching authentication. The MidenFi adapter uses the connected wallet's account.

### Para (EVM wallets)

```tsx
import { ParaSignerProvider } from "@miden-sdk/para-react";
import { MidenProvider } from "@miden-sdk/react";

function App({ existingAccountId }: { existingAccountId: string }) {
  return (
    <ParaSignerProvider
      apiKey="your-api-key"
      environment="PRODUCTION"
      importAccountId={existingAccountId}
    >
      <MidenProvider config={{ rpcUrl: "http://rpc.localhost" }}>
        <YourApp />
      </MidenProvider>
    </ParaSignerProvider>
  );
}
```

Expose Para-specific data inside your app:

```tsx
import { useParaSigner } from "@miden-sdk/para-react";

const { para, wallet, isConnected } = useParaSigner();
```

### Turnkey

```tsx
import { TurnkeySignerProvider } from "@miden-sdk/turnkey-react";
import { MidenProvider } from "@miden-sdk/react";

function App({ existingAccountId }: { existingAccountId: string }) {
  return (
    <TurnkeySignerProvider
      config={{ defaultOrganizationId: "your-org-id" }}
      importAccountId={existingAccountId}
    >
      <MidenProvider config={{ rpcUrl: "http://rpc.localhost" }}>
        <YourApp />
      </MidenProvider>
    </TurnkeySignerProvider>
  );
}
```

Connect via passkey authentication:

```tsx
import { useSigner } from "@miden-sdk/react";
import { useTurnkeySigner } from "@miden-sdk/turnkey-react";

function ConnectButton() {
  const signer = useSigner();
  const turnkey = useTurnkeySigner(); // call unconditionally — rules of hooks

  if (!signer) return null; // no signer provider mounted

  if (!signer.isConnected) {
    return <button onClick={signer.connect}>Connect</button>;
  }
  return (
    <button onClick={signer.disconnect}>
      Disconnect ({turnkey.account?.address})
    </button>
  );
}
```

### MidenFi wallet adapter

Install the adapter alongside the [React SDK](./setup.md#install). Its Miden wallet dependency requires TypeScript 5. If your Vite project uses a newer version, select TypeScript 5 before installing the adapter.

```bash
npm install -D typescript@5
npm install @miden-sdk/miden-wallet-adapter-base@0.19.1 @miden-sdk/miden-wallet-adapter-react@0.19.1
```

```tsx
import { WalletAdapterNetwork } from "@miden-sdk/miden-wallet-adapter-base";
import { MidenFiSignerProvider } from "@miden-sdk/miden-wallet-adapter-react";
import { MidenProvider } from "@miden-sdk/react";

<MidenFiSignerProvider network={WalletAdapterNetwork.Localnet}>
  <MidenProvider config={{ rpcUrl: "http://rpc.localhost" }}>
    <YourApp />
  </MidenProvider>
</MidenFiSignerProvider>
```

## Unified signer interface

Use `useSigner()` with any provider. It returns `null` when no signer provider is mounted:

```tsx
import { useSigner } from "@miden-sdk/react";

function Header() {
  const signer = useSigner();
  if (!signer) return null; // no signer provider above

  if (!signer.isConnected) {
    return <button onClick={signer.connect}>Connect {signer.name}</button>;
  }
  return <button onClick={signer.disconnect}>Disconnect</button>;
}
```

## Custom signer providers

Connect your signing service through `SignerContext`. The service must provide ECDSA K256/Keccak signatures for that account, plus its public-key commitment serialized as an SDK word.

```tsx
import { MidenProvider, SignerContext, type SignerContextValue } from "@miden-sdk/react";
import { AccountStorageMode } from "@miden-sdk/miden-sdk";

const signer: SignerContextValue = {
  name: "MyWallet",
  storeName: `mywallet_local_${signingService.identity}`,
  isConnected: signingService.isConnected,
  accountConfig: {
    publicKeyCommitment: signingService.publicKeyCommitment,
    storageMode: AccountStorageMode.public(),
    importAccountId: signingService.accountId,
  },
  signCb: async (pubKey, signingInputs) => {
    if (!signingService.isConnected) throw new Error("MyWallet is not connected");
    return signingService.signMessage(pubKey, signingInputs);
  },
  connect: async () => { await signingService.connect(); },
  disconnect: async () => { await signingService.disconnect(); },
};

<SignerContext.Provider value={signer}>
  <MidenProvider config={{ rpcUrl: "http://rpc.localhost" }}>
    <YourApp />
  </MidenProvider>
</SignerContext.Provider>
```

Build this value inside your provider's render and update it when the connection changes. Use a unique `storeName` per signing identity and chain to isolate each wallet's database.

An account ID alone cannot recover a private account's state.

## Custom `AccountComponent`s

Supply `SignerAccountConfig.customComponents` when creating an account. Setting `importAccountId` bypasses the account builder, so it cannot attach new components.

## `MultiSignerProvider`

Use `MultiSignerProvider` to switch signers at runtime. Register each provider with `<SignerSlot />` and place `MidenProvider` alongside them:

```tsx
import { MultiSignerProvider, SignerSlot, MidenProvider } from "@miden-sdk/react";
import { ParaSignerProvider } from "@miden-sdk/para-react";
import { TurnkeySignerProvider } from "@miden-sdk/turnkey-react";

function App({
  paraAccountId,
  turnkeyAccountId,
}: {
  paraAccountId: string;
  turnkeyAccountId: string;
}) {
  return (
    <MultiSignerProvider>
      <ParaSignerProvider
        apiKey="your-api-key"
        environment="PRODUCTION"
        importAccountId={paraAccountId}
      >
        <SignerSlot />
      </ParaSignerProvider>
      <TurnkeySignerProvider
        config={{ defaultOrganizationId: "your-org-id" }}
        importAccountId={turnkeyAccountId}
      >
        <SignerSlot />
      </TurnkeySignerProvider>

      <MidenProvider config={{ rpcUrl: "http://rpc.localhost" }}>
        <YourApp />
      </MidenProvider>
    </MultiSignerProvider>
  );
}
```

Connect and disconnect by name via `useMultiSigner()`:

```tsx
import { useMultiSigner } from "@miden-sdk/react";

function SignerPicker() {
  const multi = useMultiSigner();
  if (!multi) return null; // no MultiSignerProvider above

  return (
    <>
      <button onClick={() => multi.connectSigner("Para")}>Connect Para</button>
      <button onClick={() => multi.connectSigner("Turnkey")}>Connect Turnkey</button>
      <button onClick={() => multi.disconnectSigner()}>Disconnect</button>
    </>
  );
}
```

`connectSigner(name)` uses the provider's `name`; `disconnectSigner()` clears the active signer.

## Next

- [Recipes](./recipes.md) — end-to-end patterns with signer integration examples.
- [Setup](./setup.md) — client config and lifecycle.

For provider detection, wallet-managed sends, permissions and embedded app checks, see [Connect a mini-app to Bread](../../../mini-apps/bread-wallet-integration.md).
