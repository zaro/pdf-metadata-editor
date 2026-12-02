#!/usr/bin/env node
'use strict';

const { spawnSync } = require('node:child_process');

const strict = process.argv.includes('--strict');

const CHECKS = [
  {
    name: 'npm package',
    url: 'https://registry.npmjs.org/pdf-metadata-editor-mcp/latest',
    required: true,
    validate(response) {
      const body = JSON.parse(response.body);
      return `version ${body.version}`;
    }
  },
  {
    name: 'Official MCP Registry',
    url: 'https://registry.modelcontextprotocol.io/v0/servers?search=pdf-metadata-editor',
    required: true,
    validate(response) {
      const body = JSON.parse(response.body);
      const server = (body.servers || [])[0];
      if (!server) {
        throw new Error('no server returned');
      }
      const meta = server._meta && server._meta['io.modelcontextprotocol.registry/official'];
      return `${server.server.name} ${server.server.version} (${meta ? meta.status : 'unknown'})`;
    }
  },
  {
    name: 'registry icon',
    url: 'https://pdf.metadata.care/favicon-128x128.png',
    required: true,
    validate(response) {
      return response.contentType || 'ok';
    }
  },
  {
    name: 'GitHub repository',
    url: 'https://github.com/zaro/pdf-metadata-editor',
    required: true
  },
  {
    name: 'skills.sh',
    url: 'https://skills.sh/zaro/pdf-metadata-editor',
    required: false
  },
  {
    name: 'Glama listing badge',
    url: 'https://glama.ai/mcp/servers/zaro/pdf-metadata-editor/badges/score.svg',
    required: false,
    validate(response) {
      return response.contentType || 'ok';
    }
  }
];

function request(url) {
  const result = spawnSync(
    'curl',
    ['-sS', '-L', '--max-time', '20', '-w', '\n%{http_code}\n%{content_type}', url],
    { encoding: 'utf8' }
  );

  if (result.error) {
    throw new Error(result.error.code === 'ENOENT' ? 'curl is required' : result.error.message);
  }
  if (result.status !== 0) {
    throw new Error(result.stderr.trim() || `curl exited with ${result.status}`);
  }

  const lines = result.stdout.split('\n');
  const contentType = lines.pop();
  const status = Number(lines.pop());
  const body = lines.join('\n');

  if (!Number.isFinite(status)) {
    throw new Error('could not read the HTTP status');
  }
  if (status < 200 || status >= 300) {
    throw new Error(`HTTP ${status}`);
  }

  return { body, contentType };
}

function check(entry) {
  const response = request(entry.url);
  return entry.validate ? entry.validate(response) : 'ok';
}

function main() {
  let failures = 0;

  for (const entry of CHECKS) {
    try {
      const detail = check(entry);
      process.stdout.write(`ok   ${entry.name}: ${detail}\n`);
    } catch (error) {
      const level = entry.required ? 'fail' : 'wait';
      if (entry.required || strict) {
        failures += 1;
      }
      process.stdout.write(`${level} ${entry.name}: ${error.message}\n`);
    }
  }

  if (failures > 0) {
    process.stderr.write(`\n${failures} check(s) failed.\n`);
    process.exitCode = 1;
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
