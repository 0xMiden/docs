import React, { type ReactNode } from "react";
import Link from "@docusaurus/Link";
import { useDoc } from "@docusaurus/plugin-content-docs/client";
import Admonition from "@theme/Admonition";
import Layout from "@theme-original/DocItem/Layout";
import type LayoutType from "@theme/DocItem/Layout";
import type { WrapperProps } from "@docusaurus/types";
import PageActions from "@site/src/components/PageActions";

type Props = WrapperProps<typeof LayoutType>;

export default function LayoutWrapper(props: Props): ReactNode {
  const { metadata } = useDoc();
  return (
    <>
      {metadata.permalink.startsWith("/archive/compiler/") && (
        <Admonition type="info">
          <strong>Compiler archive.</strong> These pages preserve the{" "}
          <a href="https://github.com/0xMiden/compiler/tree/f662b93a0c89a8241e9851f52026c0cfde376c3c/docs/external/src">
            October 2026 snapshot
          </a>{" "}
          formerly published on Next. Installation instructions may be out of date.
          For new contracts, see the{" "}
          <Link to="/next/builder/smart-contracts/masm/">Miden Assembly guides</Link>.
        </Admonition>
      )}
      <Layout {...props} />
      <PageActions />
    </>
  );
}
