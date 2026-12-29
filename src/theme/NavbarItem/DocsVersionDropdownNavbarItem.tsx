import React from "react";
import { useLocation } from "@docusaurus/router";
import useIsBrowser from "@docusaurus/useIsBrowser";
import {
  useActiveDocContext,
  useActivePlugin,
  useDocsPreferredVersion,
  useLatestVersion,
  useVersions,
} from "@docusaurus/plugin-content-docs/client";
import VersionDropdown from "@theme-original/NavbarItem/DocsVersionDropdownNavbarItem";
import DropdownNavbarItem from "@theme/NavbarItem/DropdownNavbarItem";
import type { Props } from "@theme/NavbarItem/DocsVersionDropdownNavbarItem";

// These are the only headings that differ across the ten frozen editions.
const since012 = ["archive", "0.19", "0.18", "0.17", "0.16", "0.15", "0.14", "0.13", "0.12"];
const since016 = ["archive", "0.19", "0.18", "0.17", "0.16"];
const sectionEditions: Record<string, string[]> = {
  "index#compiler": ["archive"],
  "index#components": ["archive"],
  "index#compilation-pipeline": ["archive"],
  "usage/cargo-miden#naming": ["archive", "0.18"],
  "usage/midenc#rust-panic-strategy": ["archive", "0.18"],
  "usage/midenc#stopping-early": since016,
  "guides/debugger#non-interactive-execution": since016,
  "usage/cargo-miden#creating-an-example-project": ["0.12"],
  "usage/cargo-miden#compiling-to-miden-assembly": ["0.11"],
  "usage/cargo-miden#compiling-to-miden-package": since012,
  "usage/cargo-miden#running-a-compiled-miden-vm-program": since012,
  "usage/cargo-miden#examples": since012,
};

export default function DocsVersionDropdownNavbarItem(props: Props) {
  const { search, hash } = useLocation();
  const hydrated = useIsBrowser();
  const pluginId = useActivePlugin()?.pluginId;
  const { activeDoc, activeVersion } = useActiveDocContext(pluginId);
  const versions = useVersions("default");
  const archive = useLatestVersion("compiler-archive");
  const { savePreferredVersionName } = useDocsPreferredVersion("default");

  // Only offer editions with the same page. The default dropdown would
  // label the archive as stable and send readers to unrelated Builder pages.
  const inArchive = pluginId === "compiler-archive";
  const id = inArchive ? activeDoc?.id : activeDoc?.id.match(/^(?:reference\/)?compiler\/(.+)$/)?.[1];
  const archived = id && archive.docs.find(doc => doc.id === id);
  if (!archived || !activeVersion) return <VersionDropdown {...props} />;

  function target(path: string, edition: string) {
    // Match the static href on the first render. React otherwise leaves that
    // href untouched until the reader navigates to another section.
    if (!hydrated) return path;
    const missing = sectionEditions[id + hash]?.includes(edition) === false;
    return path + search + (missing ? "" : hash);
  }

  const releases = versions.flatMap(version => {
    const doc = version.docs.find(
      doc => doc.id === `reference/compiler/${id}` || doc.id === `compiler/${id}`,
    );
    return doc ? [{
      label: version.label,
      to: target(doc.path, version.name),
      onClick: () => savePreferredVersionName(version.name),
    }] : [];
  });
  return (
    <DropdownNavbarItem
      mobile={props.mobile}
      label={inArchive ? "Compiler archive" : activeVersion.label}
      items={[{ label: "Compiler archive", to: target(archived.path, "archive") }, ...releases]}
    />
  );
}
