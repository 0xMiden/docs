import path from 'node:path';
import type {LoadContext, Plugin} from '@docusaurus/types';

/** Resolve the homepage version and scope search to the active collection. */
export default function homeDocsVersion(context: LoadContext): Plugin {
  return {
    name: 'miden-home-docs-version',
    configureWebpack: () => ({
      resolve: {alias: {
        '@docusaurus/plugin-content-docs/client': path.join(context.siteDir, 'src/utils/homeDocsVersion.ts'),
      }},
    }),
  };
}
