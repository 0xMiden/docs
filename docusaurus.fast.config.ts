import type { Config, LoadContext, Plugin } from "@docusaurus/types";
import type { Options } from "@docusaurus/preset-classic";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import base from "./docusaurus.config";

const [stable]: string[] = JSON.parse(readFileSync(join(__dirname, "versions.json"), "utf8"));
if (!stable) throw new Error("The fast build needs a stable docs version");

const searchPlugins = new Set(["./src/plugins/docs-search.ts", "@cmfcmf/docusaurus-search-local"]);
const archiveFile = join(__dirname, ".cache/docs-fast/archive.json");

type MarkdownNode = { type: string; url?: string; children?: MarkdownNode[] };

// Only rewrite known, omitted documents. Unknown paths still go through
// Docusaurus's link checker. Leave code examples and local links untouched.
function archiveLinks() {
  const links: Record<string, string> = JSON.parse(readFileSync(archiveFile, "utf8"));
  function rewrite(node: MarkdownNode) {
    if ((node.type === "link" || node.type === "definition") && node.url?.startsWith("versioned_docs/")) {
      const [source] = node.url.split(/[?#]/, 1);
      if (links[source]) node.url = links[source] + node.url.slice(source.length);
    }
    node.children?.forEach(rewrite);
  }
  return rewrite;
}

function fastPreview({ siteDir }: LoadContext): Plugin {
  return {
    name: "miden-fast-preview",
    configureWebpack({ cache }) {
      return {
        // The custom search bar needs the index provider, even without a navbar item.
        resolve: { alias: { "@theme/SearchBar": "@docusaurus/Noop" } },
        // Preserve Docusaurus's client/server cache names and invalidation rules.
        // Keep the preview cache across npm ci and separate from production builds.
        ...(typeof cache === "object" && cache.type === "filesystem" && {
          cache: {
            type: "filesystem" as const,
            cacheDirectory: join(siteDir, ".cache/docs-fast/webpack"),
            buildDependencies: { config: [join(siteDir, "docusaurus.config.ts"), archiveFile] },
          },
        }),
      };
    },
  };
}

const config: Config = {
  ...base,
  onBrokenLinks: "throw",
  onBrokenMarkdownLinks: "throw",
  presets: base.presets.map((preset) => {
    if (!Array.isArray(preset) || preset[0] !== "classic") return preset;
    const options = preset[1] as Options;
    if (!options.docs) throw new Error("Missing docs configuration");
    return ["classic", {
      ...options,
      docs: {
        ...options.docs,
        onlyIncludeVersions: ["current", stable],
        beforeDefaultRemarkPlugins: [archiveLinks, ...(options.docs.beforeDefaultRemarkPlugins ?? [])],
      },
    }];
  }),
  plugins: [
    ...base.plugins.filter((plugin) => {
      const name = Array.isArray(plugin) ? plugin[0] : plugin;
      return typeof name !== "string" || !searchPlugins.has(name);
    }),
    fastPreview,
  ],
};

export default config;
