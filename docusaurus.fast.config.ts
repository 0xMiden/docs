import type { Config, LoadContext, Plugin } from "@docusaurus/types";
import type { Options } from "@docusaurus/preset-classic";
import { join } from "node:path";
import base from "./docusaurus.config";
import versions from "./versions.json";

const archiveFile = join(__dirname, ".cache/docs-fast/archive.json");
type MarkdownNode = { type: string; url?: string; children?: MarkdownNode[] };

// Only rewrite known archived docs. Leave missing links to Docusaurus.
function archiveLinks(links: Record<string, string> = require(archiveFile)) {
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
      // The custom search bar needs the index provider even without a navbar item.
      const resolve = { alias: { "@theme/SearchBar": "@docusaurus/Noop" } };
      if (typeof cache !== "object" || cache.type !== "filesystem") return { resolve };
      return {
        resolve,
        cache: {
          type: "filesystem",
          cacheDirectory: join(siteDir, ".cache/docs-fast/webpack"),
          buildDependencies: { config: [join(siteDir, "docusaurus.config.ts"), archiveFile] },
        },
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
        onlyIncludeVersions: ["current", versions[0]],
        beforeDefaultRemarkPlugins: [archiveLinks, ...(options.docs.beforeDefaultRemarkPlugins ?? [])],
      },
    }];
  }),
  plugins: [
    ...base.plugins.filter((plugin) => !Array.isArray(plugin) || plugin[0] !== "./src/plugins/docs-search.ts"),
    fastPreview,
  ],
};

export default config;
