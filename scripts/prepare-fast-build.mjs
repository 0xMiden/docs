import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { loadSite } from "@docusaurus/core/lib/server/site.js";

// Use the same metadata as production for archived slugs, numbered files and
// category indexes. Loading metadata does not bundle, render or index pages.
process.env.NODE_ENV = "production";
const { props } = await loadSite({ siteDir: process.cwd() });
const docs = props.plugins.find((plugin) => plugin.name === "docusaurus-plugin-content-docs");
const links = {};
for (const version of docs.content.loadedVersions) {
  if (version.isLast || version.versionName === "current") continue;
  for (const { source, permalink } of version.docs) {
    links[source.replace(/^@site\//, "")] = new URL(permalink, props.siteConfig.url).href;
  }
}

const dir = join(props.siteDir, ".cache/docs-fast");
mkdirSync(dir, { recursive: true });
const file = join(dir, "archive.json");
const json = JSON.stringify(links, Object.keys(links).sort());
if (!existsSync(file) || readFileSync(file, "utf8") !== json) writeFileSync(file, json);
