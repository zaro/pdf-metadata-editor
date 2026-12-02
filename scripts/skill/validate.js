#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '..', '..');
const SKILL_DIR = path.join(REPO_ROOT, 'skills', 'pdf-metadata');
const SKILL_FILE = path.join(SKILL_DIR, 'SKILL.md');
const PLUGIN_FILE = path.join(SKILL_DIR, '.claude-plugin', 'plugin.json');
const MCP_FILE = path.join(SKILL_DIR, '.mcp.json');
const MARKETPLACE_FILE = path.join(REPO_ROOT, '.claude-plugin', 'marketplace.json');
const SERVER_FILE = path.join(REPO_ROOT, 'npm', 'server.json');
const POM_FILE = path.join(REPO_ROOT, 'pom.xml');
const NPM_PACKAGE_FILE = path.join(REPO_ROOT, 'npm', 'package.json');

const errors = [];
const warnings = [];

function error(message) {
  errors.push(message);
}

function warn(message) {
  warnings.push(message);
}

function readText(file) {
  return fs.readFileSync(file, 'utf8');
}

function readJson(file, label) {
  try {
    return JSON.parse(readText(file));
  } catch (e) {
    error(`${label}: invalid JSON (${e.message})`);
    return null;
  }
}

function parseFrontmatter(text) {
  const lines = text.split(/\r?\n/);
  if (lines[0] !== '---') {
    return null;
  }
  const end = lines.indexOf('---', 1);
  if (end < 0) {
    return null;
  }

  const result = {};
  let parent = null;

  for (const raw of lines.slice(1, end)) {
    if (!raw.trim() || raw.trim().startsWith('#')) {
      continue;
    }
    const indented = /^\s+/.test(raw);
    const line = raw.trim();
    const separator = line.indexOf(':');
    if (separator < 0) {
      continue;
    }
    const key = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim().replace(/^["']|["']$/g, '');

    if (indented) {
      if (parent) {
        result[parent][key] = value;
      }
    } else if (value === '') {
      parent = key;
      result[key] = {};
    } else {
      parent = null;
      result[key] = value;
    }
  }

  return result;
}

function check(condition, message) {
  if (!condition) {
    error(message);
  }
}

function pomVersion() {
  const match = /<version>([^<]+)<\/version>/.exec(readText(POM_FILE));
  return match ? match[1].trim() : null;
}

// ---------------------------------------------------------------------------
// Skill
// ---------------------------------------------------------------------------

if (!fs.existsSync(SKILL_FILE)) {
  error('skills/pdf-metadata/SKILL.md is missing');
} else {
  const text = readText(SKILL_FILE);
  const frontmatter = parseFrontmatter(text);

  if (!frontmatter) {
    error('SKILL.md must start with YAML frontmatter');
  } else {
    const { name, description, license } = frontmatter;
    check(name === path.basename(SKILL_DIR), `SKILL.md name "${name}" must match the folder "pdf-metadata"`);
    check(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name || ''), `SKILL.md name "${name}" must be lowercase kebab-case`);
    check((name || '').length <= 64, 'SKILL.md name must be at most 64 characters');
    check(Boolean(description), 'SKILL.md description is required');
    check(!description || description.length <= 1024, 'SKILL.md description must be at most 1024 characters');
    check(!description || description.length >= 80, 'SKILL.md description is too short to help agents match the skill');
    check(Boolean(license), 'SKILL.md license is recommended for distributed skills');

    if (description && description.length > 0) {
      const keywords = ['pdf', 'metadata', 'batch', 'rename', 'export', 'import'];
      const lower = description.toLowerCase();
      const missing = keywords.filter((keyword) => !lower.includes(keyword));
      if (missing.length > 0) {
        warn(`SKILL.md description is missing trigger keywords: ${missing.join(', ')}`);
      }
    }
  }

  // Relative links in the body must resolve.
  const links = [...text.matchAll(/\]\(([^)]+)\)/g)].map((match) => match[1]);
  for (const link of links) {
    if (/^(https?:|mailto:|#)/.test(link)) {
      continue;
    }
    const target = link.split('#')[0];
    if (!target) {
      continue;
    }
    if (!fs.existsSync(path.join(SKILL_DIR, target))) {
      error(`SKILL.md links to a missing file: ${target}`);
    }
  }

  for (const file of ['references/tools.md', 'references/workflows.md', 'references/setup.md', 'references/safety-and-licensing.md']) {
    if (!fs.existsSync(path.join(SKILL_DIR, file))) {
      error(`Missing skill reference: ${file}`);
    }
  }

  if (/\b(TODO|FIXME|TBD)\b/.test(text)) {
    error('SKILL.md contains a TODO/FIXME/TBD marker');
  }
}

for (const asset of ['assets/icon.png', 'assets/icon-400.png']) {
  if (!fs.existsSync(path.join(SKILL_DIR, asset))) {
    error(`Missing skill asset: ${asset}`);
  }
}

// ---------------------------------------------------------------------------
// Plugin and MCP config
// ---------------------------------------------------------------------------

const plugin = fs.existsSync(PLUGIN_FILE) ? readJson(PLUGIN_FILE, 'plugin.json') : null;
if (!plugin) {
  error('skills/pdf-metadata/.claude-plugin/plugin.json is missing');
} else {
  check(plugin.name === 'pdf-metadata', 'plugin.json name must be "pdf-metadata"');
  check(Boolean(plugin.description), 'plugin.json description is required');
  check(Boolean(plugin.license), 'plugin.json license is required');
  if (plugin.icon && !fs.existsSync(path.resolve(SKILL_DIR, plugin.icon))) {
    error(`plugin.json icon does not exist: ${plugin.icon}`);
  }
  if (plugin.version) {
    const version = pomVersion();
    check(plugin.version === version, `plugin.json version "${plugin.version}" must match pom.xml "${version}"`);
  }
}

const mcp = fs.existsSync(MCP_FILE) ? readJson(MCP_FILE, '.mcp.json') : null;
if (!mcp) {
  error('skills/pdf-metadata/.mcp.json is missing');
} else {
  const server = mcp.mcpServers && mcp.mcpServers['pdf-metadata-editor'];
  check(Boolean(server), '.mcp.json must define mcpServers.pdf-metadata-editor');
  if (server) {
    check(server.command === 'npx', '.mcp.json command must be npx');
    check(Array.isArray(server.args) && server.args.includes('pdf-metadata-editor-mcp'), '.mcp.json args must include pdf-metadata-editor-mcp');
  }
}

// ---------------------------------------------------------------------------
// Marketplace
// ---------------------------------------------------------------------------

const marketplace = fs.existsSync(MARKETPLACE_FILE) ? readJson(MARKETPLACE_FILE, 'marketplace.json') : null;
if (!marketplace) {
  error('.claude-plugin/marketplace.json is missing');
} else {
  check(Boolean(marketplace.name), 'marketplace.json name is required');
  check(Boolean(marketplace.owner && marketplace.owner.name), 'marketplace.json owner.name is required');
  check(Array.isArray(marketplace.plugins) && marketplace.plugins.length > 0, 'marketplace.json must list at least one plugin');

  for (const entry of marketplace.plugins || []) {
    const source = entry.source;
    if (typeof source !== 'string' || !source.startsWith('./')) {
      error(`marketplace entry "${entry.name}" source must be a relative ./ path`);
      continue;
    }
    const sourceDir = path.resolve(REPO_ROOT, source);
    if (!fs.existsSync(sourceDir)) {
      error(`marketplace entry "${entry.name}" source does not exist: ${source}`);
      continue;
    }
    const entryManifest = path.join(sourceDir, '.claude-plugin', 'plugin.json');
    if (fs.existsSync(entryManifest)) {
      const manifest = readJson(entryManifest, `${entry.name}/plugin.json`);
      if (manifest && manifest.name !== entry.name) {
        error(`marketplace entry "${entry.name}" does not match plugin.json name "${manifest.name}"`);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Registry and package metadata
// ---------------------------------------------------------------------------

const server = fs.existsSync(SERVER_FILE) ? readJson(SERVER_FILE, 'server.json') : null;
const version = pomVersion();
if (!server) {
  error('npm/server.json is missing');
} else {
  check(server.name === 'io.github.zaro/pdf-metadata-editor', 'server.json name must be io.github.zaro/pdf-metadata-editor');
  check(server.version === version, `server.json version "${server.version}" must match pom.xml "${version}"`);
  check(Boolean(server.title), 'server.json title is recommended');
  check(Boolean(server.websiteUrl), 'server.json websiteUrl is recommended');
  check(Array.isArray(server.icons) && server.icons.length > 0, 'server.json icons are recommended');
  check((server.description || '').length <= 100, 'server.json description must be at most 100 characters');

  const pkg = (server.packages || [])[0];
  check(Boolean(pkg), 'server.json must define an npm package');
  if (pkg) {
    check(pkg.registryType === 'npm', 'server.json package registryType must be npm');
    check(pkg.identifier === 'pdf-metadata-editor-mcp', 'server.json package identifier must be pdf-metadata-editor-mcp');
    check(pkg.version === server.version, 'server.json package version must match server.version');
    check(pkg.transport && pkg.transport.type === 'stdio', 'server.json package transport must be stdio');
  }

  const npmPackage = fs.existsSync(NPM_PACKAGE_FILE) ? readJson(NPM_PACKAGE_FILE, 'package.json') : null;
  if (npmPackage) {
    check(npmPackage.name === pkg.identifier, 'npm/package.json name must match server.json package identifier');
    check(npmPackage.mcpName === server.name, 'npm/package.json mcpName must match server.json name');
  }
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

for (const message of warnings) {
  process.stderr.write(`warning: ${message}\n`);
}

if (errors.length > 0) {
  process.stderr.write(`\n${errors.length} error(s):\n`);
  for (const message of errors) {
    process.stderr.write(`  - ${message}\n`);
  }
  process.exitCode = 1;
} else {
  process.stdout.write(`Skill validation passed${warnings.length ? ` with ${warnings.length} warning(s)` : ''}.\n`);
}
