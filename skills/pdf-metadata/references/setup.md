# Setup

The server is a local stdio process. Pick the installation route that matches the client.

This file mirrors the generic client shapes in `docs/mcp-clients.md`; keep the two in sync when a client changes its format.

## Claude Code plugin (recommended)

```sh
claude plugin marketplace add zaro/pdf-metadata-editor
claude plugin install pdf-metadata@pdf-metadata-editor
```

The plugin bundles the skill and the MCP server configuration. Start a new session after installing.

## Generic `mcpServers` client

Works for Claude Desktop, Claude Code, Cursor, and Windsurf. Use the client's own config file location.

```json
{
  "mcpServers": {
    "pdf-metadata-editor": {
      "command": "npx",
      "args": ["-y", "pdf-metadata-editor-mcp"]
    }
  }
}
```

Config locations:

- **Claude Desktop**: `claude_desktop_config.json` under `~/Library/Application Support/Claude` (macOS), `%APPDATA%\Claude` (Windows), or `~/.config/Claude` (Linux)
- **Cursor**: `~/.cursor/mcp.json`, or `.cursor/mcp.json` in a project
- **Windsurf**: `~/.codeium/windsurf/mcp_config.json`
- **Cline**: `cline_mcp_settings.json` in the VS Code Cline extension settings

## Claude Code without the plugin

```sh
claude mcp add --transport stdio pdf-metadata-editor -- npx -y pdf-metadata-editor-mcp
```

Add `--scope project` for a project-scoped server, or write `.mcp.json` with the generic shape above.

## OpenCode

```sh
opencode mcp add pdf-metadata-editor -- npx -y pdf-metadata-editor-mcp
```

Add `--global` for a global server, or configure `opencode.json` / `opencode.jsonc`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "pdf-metadata-editor": {
        "type": "local",
        "command": ["npx", "-y", "pdf-metadata-editor-mcp"]
      }
    }
  }
}
```

## VS Code / Copilot

VS Code uses `servers`, not `mcpServers`. Put this in `.vscode/mcp.json`:

```json
{
  "servers": {
    "pdf-metadata-editor": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "pdf-metadata-editor-mcp"]
    }
  }
}
```

## Codex

Add to `~/.codex/config.toml`, or `.codex/config.toml` for a project:

```toml
[mcp_servers.pdf-metadata-editor]
command = "npx"
args = ["-y", "pdf-metadata-editor-mcp"]
```

## Desktop app or CLI install

If the desktop application or `pmedit-cli` is already installed, no npm package is needed:

```sh
pmedit-cli --mcp
```

Print a ready-to-use configuration for the installed app:

```sh
pmedit-cli --help-mcp
```

The desktop app shows the same guide under **Help → MCP**.

## Restrict access

By default the server can only touch the client's working directory. Narrow it further when the user works in one folder:

```json
{
  "mcpServers": {
    "pdf-metadata-editor": {
      "command": "npx",
      "args": ["-y", "pdf-metadata-editor-mcp", "--mcp-root", "/absolute/path/to/pdfs"]
    }
  }
}
```

Add `--mcp-read-only` to disable every mutating tool. This is a good default for agents that only need to inspect documents.

## Verify the installation

```sh
npx -y pdf-metadata-editor-mcp --doctor
```

The doctor prints the selected runtime, JAR path, root, batch limit, and write mode. If the client still shows no `pdf_*` tools, restart the client, then check the server log printed on stderr at startup.

## Requirements and fallbacks

- Node.js 18+ for the npm route. Platform bundles cover Linux x64/arm64, macOS arm64, and Windows x64/arm64.
- On other platforms, or when optional dependencies are omitted, install Java 17+.
- Set `PDF_METADATA_EDITOR_JAVA=/path/to/java` to choose a Java runtime.
- Set `PDF_METADATA_EDITOR_JAR=/path/to/pdf-metadata-editor.jar` to use a custom build.

More client detail: <https://pdf.metadata.care/help/mcp/>
