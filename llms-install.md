# Installing the PDF Metadata Editor MCP server

This repository contains a local stdio MCP server for reading and editing PDF metadata. It is also published as the npm package `pdf-metadata-editor-mcp`.

## Install and configure

Use Node.js 18 or newer. No API key is required.

```sh
npx -y pdf-metadata-editor-mcp --doctor
```

Add the server to the MCP client's configuration:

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

Claude Code:

```sh
claude mcp add --transport stdio pdf-metadata-editor -- npx -y pdf-metadata-editor-mcp
```

OpenCode:

```sh
opencode mcp add pdf-metadata-editor -- npx -y pdf-metadata-editor-mcp
```

VS Code / Copilot use a `servers` object in `.vscode/mcp.json`:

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

For the desktop app or a CLI install, use:

```sh
pmedit-cli --mcp
```

## Scope and safety

The server can only touch files inside its MCP root. The root defaults to the client's working directory; restrict it with `--mcp-root /absolute/path`. Add `--mcp-read-only` to disable every mutating tool.

- Reads and field discovery are free.
- Write and batch tools may require a Pro license; the server returns a clear error.
- `pdf_clear_metadata` and `pdf_rename` are destructive. Confirm before running them on originals.
- Password-protected PDFs need `ownerPassword`.

## Tools

`pdf_list_fields`, `pdf_read_metadata`, `pdf_set_metadata`, `pdf_clear_metadata`, `pdf_rename`, `pdf_export_json`, `pdf_export_yaml`, `pdf_export_csv`, `pdf_import_from_filename`, `pdf_import_from_json`, `pdf_import_from_yaml`, `pdf_import_from_csv`, `pdf_license`.

## Verify

1. Start the server.
2. Confirm `pdf_list_fields` and `pdf_read_metadata` appear in the tool list.
3. Call `pdf_list_fields` to discover field IDs.
4. Call `pdf_read_metadata` with `{"paths": ["some.pdf"]}`.

If the tools are missing, run `npx -y pdf-metadata-editor-mcp --doctor`, restart the client, and check the server log path printed on stderr.

Documentation: <https://pdf.metadata.care/help/mcp/>
