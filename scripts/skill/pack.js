#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const SKILL_DIR = path.join(REPO_ROOT, 'skills', 'pdf-metadata');
const MARKETPLACE_FILE = path.join(REPO_ROOT, '.claude-plugin', 'marketplace.json');
const POM_FILE = path.join(REPO_ROOT, 'pom.xml');
const NPM_PACKAGE_FILE = path.join(REPO_ROOT, 'npm', 'package.json');

function valueFor(flag) {
  const index = process.argv.indexOf(flag);
  if (index < 0 || index === process.argv.length - 1) {
    return null;
  }
  return process.argv[index + 1];
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function pomVersion() {
  const match = /<version>([^<]+)<\/version>/.exec(fs.readFileSync(POM_FILE, 'utf8'));
  if (!match) {
    throw new Error('Could not read the project version from pom.xml');
  }
  return match[1].trim();
}

function copySkill(target, options) {
  fs.cpSync(SKILL_DIR, target, {
    recursive: true,
    filter: (source) => {
      const relative = path.relative(SKILL_DIR, source);
      if (options && options.pure) {
        return relative !== '.claude-plugin' && relative !== '.mcp.json';
      }
      return true;
    }
  });
}

function hasCommand(command, args) {
  return spawnSync(command, args, { stdio: 'ignore' }).status === 0;
}

function archive(kind, sourceDir, name, outputDir) {
  if (kind === 'zip' && hasCommand('zip', ['-v'])) {
    const output = path.join(outputDir, name);
    const result = spawnSync('zip', ['-qr', output, path.basename(sourceDir)], { cwd: path.dirname(sourceDir) });
    if (result.status !== 0) {
      throw new Error(`zip failed for ${name}`);
    }
    return output;
  }

  if (hasCommand('tar', ['--version'])) {
    const tarName = name.replace(/\.zip$/, '.tar.gz');
    const tarOutput = path.join(outputDir, tarName);
    const result = spawnSync('tar', ['-czf', tarOutput, '-C', path.dirname(sourceDir), path.basename(sourceDir)]);
    if (result.status !== 0) {
      throw new Error(`tar failed for ${tarName}`);
    }
    return tarOutput;
  }

  return null;
}

function main() {
  const version = pomVersion();
  const npm = readJson(NPM_PACKAGE_FILE).version;
  const out = path.resolve(REPO_ROOT, valueFor('--out') || path.join('dist', 'skill'));

  const relative = path.relative(REPO_ROOT, out);
  const insideRepo = relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
  const insideDist = relative === 'dist' || relative.startsWith(`dist${path.sep}`);
  const ancestorOfRepo = out === REPO_ROOT || REPO_ROOT.startsWith(out + path.sep);
  const filesystemRoot = out === path.parse(out).root;
  if (ancestorOfRepo || filesystemRoot || (insideRepo && !insideDist)) {
    throw new Error('--out must be inside dist/ or outside the repository');
  }

  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });

  const skillTarget = path.join(out, 'skill', 'pdf-metadata');
  fs.mkdirSync(path.dirname(skillTarget), { recursive: true });
  copySkill(skillTarget, { pure: true });

  const pluginTarget = path.join(out, 'claude-plugin', 'pdf-metadata');
  fs.mkdirSync(path.dirname(pluginTarget), { recursive: true });
  copySkill(pluginTarget);

  const pluginManifest = path.join(pluginTarget, '.claude-plugin', 'plugin.json');
  const plugin = readJson(pluginManifest);
  plugin.version = version;
  fs.writeFileSync(pluginManifest, `${JSON.stringify(plugin, null, 2)}\n`);

  const marketplaceRoot = path.join(out, 'marketplace');
  const marketplace = readJson(MARKETPLACE_FILE);
  marketplace.plugins = (marketplace.plugins || []).map((entry) => ({
    ...entry,
    source: `./plugins/${entry.name}`
  }));
  fs.mkdirSync(path.join(marketplaceRoot, '.claude-plugin'), { recursive: true });
  fs.writeFileSync(
    path.join(marketplaceRoot, '.claude-plugin', 'marketplace.json'),
    `${JSON.stringify(marketplace, null, 2)}\n`
  );
  fs.cpSync(pluginTarget, path.join(marketplaceRoot, 'plugins', 'pdf-metadata'), { recursive: true });

  const skillArchive = archive('zip', skillTarget, 'pdf-metadata-skill.zip', out);
  const pluginArchive = archive('zip', pluginTarget, 'pdf-metadata-plugin.zip', out);
  const marketplaceArchive = archive('zip', marketplaceRoot, 'pdf-metadata-marketplace.zip', out);

  const readme = [
    '# PDF Metadata Editor skill bundle',
    '',
    `- Project version: ${version}`,
    `- npm package version: ${npm}`,
    '',
    'Contents:',
    '',
    '- `skill/pdf-metadata/` — Agent Skills package (SKILL.md, references, assets).',
    '- `claude-plugin/pdf-metadata/` — Claude Code plugin with the bundled MCP server configuration.',
    '- `marketplace/` — a self-contained Claude Code marketplace listing the plugin.',
    '',
    'Archives:',
    '',
    ...[skillArchive, pluginArchive, marketplaceArchive].filter(Boolean).map((file) => `- ${path.basename(file)}`),
    '',
    'Validate the plugin before submitting it:',
    '',
    '```sh',
    'claude plugin validate ./claude-plugin/pdf-metadata',
    'claude plugin validate ./marketplace',
    '```',
    ''
  ].join('\n');
  fs.writeFileSync(path.join(out, 'README.md'), readme);

  process.stdout.write(`Built skill bundles in ${path.relative(REPO_ROOT, out)} for version ${version}.\n`);
  if (!skillArchive) {
    process.stderr.write('warning: neither zip nor tar was available; only directories were written\n');
  }
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }
}
