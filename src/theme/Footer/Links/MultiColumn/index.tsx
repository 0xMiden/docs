import React from "react";
import { useActivePluginAndVersion } from "@docusaurus/plugin-content-docs/client";
import MultiColumn from "@theme-original/Footer/Links/MultiColumn";
import type { Props } from "@theme/Footer/Links/MultiColumn";

// The footer is shared, but only historical versions have a Compiler reference.
export default function FooterLinks({ columns }: Props) {
  const version = useActivePluginAndVersion()?.activeVersion;
  const compiler = version?.docs.find(
    (doc) => doc.id === "reference/compiler/index" || doc.id === "compiler/index",
  );
  const links = columns.map((column) => ({
    ...column,
    items: column.items.flatMap((item) => {
      if (!("to" in item) || item.to !== "/reference/compiler") return [item];
      return compiler ? [{ ...item, to: compiler.path }] : [];
    }),
  }));
  return <MultiColumn columns={links} />;
}
