import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import path from 'node:path';
import {test} from 'node:test';
import {loadFreshModule} from '@docusaurus/utils';
import {compile} from '@mdx-js/mdx';
import yaml from 'yaml';

const nextTemplateRevision = 'db336928485db631860dbd1a604825ef70916461';
const stableTemplateRevision = 'a95753e1724528209078c6b634d9af6355f56ecf';
const nextToolsRevision = 'aa67fa3234a1b643bd50739760ea64a67fcdefa5';
const stableToolsRevision = 'b746c50e25bb027bc78ab7510e2a9bc2c15b44a9';
const versions = [
  {root: 'docs', sidebar: 'sidebars.ts'},
  {root: 'versioned_docs/version-0.17', sidebar: 'versioned_sidebars/version-0.17-sidebars.json'},
];
if (existsSync('versioned_docs/version-0.19')) {
  versions.push({root: 'versioned_docs/version-0.19', sidebar: 'versioned_sidebars/version-0.19-sidebars.json'});
}
const directory = 'builder/agentic';

function readPage(root, name) {
  return readFileSync(path.join(root, directory, `${name}.md`), 'utf8');
}

function bashCommands(source) {
  return [...source.matchAll(/```bash\n([\s\S]*?)```/g)].map(match => match[1]).join('\n');
}

function docIds(item) {
  if (typeof item === 'string') return [item];
  if (item.type === 'doc') return [item.id];
  if (item.type === 'category') {
    return [
      ...(item.link?.type === 'doc' ? [item.link.id] : []),
      ...item.items.flatMap(docIds),
    ];
  }
  return [];
}

async function linkTargets(source) {
  const targets = [];
  await compile(source, {remarkPlugins: [function collectLinks() {
    return function walk(node) {
      if (node.type === 'link') targets.push(node.url);
      if (['mdxJsxFlowElement', 'mdxJsxTextElement'].includes(node.type) && node.name === 'Card') {
        const href = node.attributes.find(attribute => attribute.name === 'href');
        if (href) {
          assert.equal(typeof href.value, 'string', 'Card href must be a static string for version-local validation');
          targets.push(href.value);
        }
      }
      node.children?.forEach(walk);
    };
  }]});
  return targets;
}

function assertVersionLocalLink(root, filename, target) {
  if (/^https?:/.test(target)) return;
  assert.ok(!target.startsWith('/'), `${filename}: version-escaping link ${target}`);
  const pathname = target.split(/[?#]/)[0];
  if (!pathname) return;
  const resolved = path.resolve(path.dirname(filename), pathname);
  assert.ok(resolved.startsWith(path.resolve(root) + path.sep), target);
  const candidates = [resolved, `${resolved}.md`, `${resolved}.mdx`,
    path.join(resolved, 'index.md'), path.join(resolved, 'index.mdx')];
  assert.ok(candidates.some(candidate => existsSync(candidate) && /\.mdx?$/.test(candidate)),
    `${filename}: missing ${target}`);
}

test('link validation includes Card hrefs as well as Markdown links', async () => {
  assert.deepEqual(await linkTargets('[Setup](setup.md)\n\n<Card title="Build" href="./first-app">Build</Card>'),
    ['setup.md', './first-app']);
});

test('Card links reject missing destinations and paths that escape the selected release', async () => {
  const filename = 'docs/builder/agentic/index.md';
  for (const href of ['./missing-card-destination', '/next/builder/agentic/setup']) {
    const targets = await linkTargets(`<Card title="Invalid" href="${href}">Invalid</Card>`);
    assert.throws(() => assertVersionLocalLink('docs', filename, targets[0]));
  }
  assertVersionLocalLink('docs', filename, './setup');
  assertVersionLocalLink('docs', filename, '../smart-contracts/');
});

// Validate each release against its own sidebar so current docs can evolve independently.
for (const {root, sidebar} of versions) {
  const pages = readdirSync(path.join(root, directory)).filter(file => file.endsWith('.md')).sort();

  test(`${root}: clone and setup precede checkout and installed-context checks`, () => {
    const setup = readPage(root, 'setup');
    const checks = readPage(root, 'templates');
    const commands = bashCommands(setup);
    const clone = root === 'versioned_docs/version-0.17'
      ? 'git clone --recurse-submodules https://github.com/0xMiden/agentic-template\ncd agentic-template'
      : 'git clone https://github.com/0xMiden/agentic-template\ncd agentic-template';
    const position = commands.indexOf(clone);
    assert.ok(position >= 0, 'canonical clone and cd must appear together');
    assert.ok(setup.indexOf('## Prerequisites') < setup.indexOf(clone));
    assert.doesNotMatch(commands.slice(0, position), /git (?:rev-parse|submodule)|bash (?:scripts\/|setup\.sh)|cd (?:project|frontend)-template|node node_modules/);
    assert.ok(commands.indexOf('bash setup.sh') > position + clone.length);
    if (root !== 'versioned_docs/version-0.17') {
      const templateRevision = root === 'docs' ? nextTemplateRevision : stableTemplateRevision;
      const toolsRevision = root === 'docs' ? nextToolsRevision : stableToolsRevision;
      const pinned = `git switch --detach ${templateRevision}\ngit submodule update --init --recursive`;
      assert.ok(commands.indexOf(pinned) > position, 'select the template before initializing submodules');
      assert.ok(commands.indexOf(pinned) < commands.indexOf('bash setup.sh'));
      assert.ok(bashCommands(checks).includes(`git -C ../agent-tools switch --detach ${toolsRevision}\npython3 ../agent-tools/`));
    }
    assert.match(commands, /git submodule update --init --recursive/);
    assert.doesNotMatch(commands, /--remote/);
    assert.doesNotMatch(commands, /journey\.sh doctor|rustc --version|midenup show|node --version|yarn --version|check-consumer/);
    assert.match(checks, /\[Set up agentic-template\]\(setup\.md\)/);
    assert.match(bashCommands(checks), /bash scripts\/journey\.sh doctor/);
    assert.ok(checks.indexOf('## Check the release') < checks.indexOf('## Load the right instructions'));
    assert.match(checks, /\[Build your first app\]\(first-app\.md\)/);
    assert.match(readPage(root, 'first-app'), /\[Check your setup\]\(templates\.md\)/);
  });

  test(`${root}: the default cards follow the agentic-template journey`, () => {
    const landing = readPage(root, 'index');
    assert.match(landing, /agentic-template/);
    assert.doesNotMatch(landing, /choose a template/i);
    const cards = [...landing.matchAll(/<Card title="([^"]+)" href="([^"]+)"/g)];
    assert.deepEqual(cards.slice(0, 4).map(match => [match[1], match[2]]), [
      ['Set up agentic-template', './setup'],
      ['Check your setup', './templates'],
      ['Build your first app', './first-app'],
      ['Verify your app', './verify'],
    ]);
    assert.match(readPage(root, 'setup'), /## Other starting points \(optional\)/);
    assert.match(readPage(root, 'tools'), /optional/i);
  });

  test(`${root}: optional skills follow the main sidebar journey`, async () => {
    const {builderSidebar} = await loadFreshModule(path.resolve(sidebar));
    const category = builderSidebar.find(item => item.label === 'Agentic');
    assert.deepEqual(docIds(category), ['index', 'setup', 'templates', 'first-app', 'verify',
      'recover', 'network-handoff', 'tools'].map(name => `${directory}/${name}`));
    assert.equal(category.items.at(-1).label, 'Optional resources');
    assert.match(readPage(root, 'setup'), /title: "Set up agentic-template"/);
    assert.match(readPage(root, 'templates'), /title: "Check your setup"/);
  });

  test(`${root}: Agentic navigation covers its pages and stays a Build sibling`, async () => {
    const {builderSidebar} = await loadFreshModule(path.resolve(sidebar));
    const category = builderSidebar.find(item => item.type === 'category' && item.label === 'Agentic');
    assert.ok(category, `${sidebar}: missing Agentic category`);
    assert.equal(category.link?.type, 'doc');
    assert.equal(category.link.id, 'builder/agentic/index');
    const ids = docIds(category);
    assert.equal(new Set(ids).size, ids.length, `${sidebar}: duplicate Agentic doc IDs`);
    assert.deepEqual(ids.sort(), pages.map(file => `${directory}/${file.slice(0, -3)}`));
    const build = builderSidebar.findIndex(item => item.value?.includes('>Build<'));
    const solutions = builderSidebar.findIndex(item => item.value?.includes('>Solutions<'));
    const agentic = builderSidebar.indexOf(category);
    assert.ok(build >= 0 && agentic > build && agentic < solutions);
  });

  for (const file of pages) {
    test(`${root}/${file}: valid frontmatter and compilable MDX`, async () => {
      const source = readFileSync(path.join(root, directory, file), 'utf8');
      const match = source.match(/^---\n([\s\S]+?)\n---\n([\s\S]*)$/);
      assert.ok(match, `${file}: missing frontmatter`);
      const [, frontmatter, body] = match;
      const metadata = yaml.parse(frontmatter);
      assert.ok(metadata?.title && metadata.description);
      await compile(body);
    });
    test(`${root}/${file}: Markdown and Card links resolve without changing version`, async () => {
      const filename = path.join(root, directory, file);
      const source = readFileSync(filename, 'utf8').replace(/^---\n[\s\S]+?\n---\n/, '');
      for (const target of await linkTargets(source)) assertVersionLocalLink(root, filename, target);
    });
  }
}

test('current onboarding updates the 0.17 checker and contract commands and keeps page titles', () => {
  for (const name of ['index', 'setup', 'templates', 'first-app', 'verify', 'tools']) {
    const current = readPage('docs', name);
    const stable = readPage('versioned_docs/version-0.17', name);
    const expected = bashCommands(stable)
      .replace('git clone --recurse-submodules ', 'git clone ')
      .replace('git submodule update', `git switch --detach ${nextTemplateRevision}\ngit submodule update`)
      .replace('git rev-parse HEAD\ngit submodule status --recursive',
        'git -C project-template rev-parse HEAD\ngit -C frontend-template rev-parse HEAD')
      .replace('midenup show active-toolchain', 'cargo tree --locked -p miden-assembly --depth 0')
      .replace(String.raw`python3 ../agent-tools/scripts/agent_tools.py check-consumer \
  --project project-template --profile rust \
  --docs-version 0.17 --docs-channel stable
`, '')
      .replace('python3 ../agent-tools/', `git -C ../agent-tools switch --detach ${nextToolsRevision}\npython3 ../agent-tools/`)
      .replace('cd agent-tools\n', `cd agent-tools\ngit switch --detach ${nextToolsRevision}\n`)
      .replaceAll('--docs-version 0.17', '--docs-version 0.19')
      .replace(`(
  MIDENUP_HOME="$(midenup show home)"
  export MIDENUP_HOME
  bash scripts/journey.sh contracts
)`, 'bash scripts/journey.sh contracts');
    assert.equal(bashCommands(current), expected, `${name}: command drift`);
    assert.equal(yaml.parse(current.split('---')[1]).title,
      yaml.parse(stable.split('---')[1]).title, `${name}: title drift`);
  }
});
