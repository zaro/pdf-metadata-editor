---
name: pdf-metadata
description: Read, edit, clear, rename, and export or import PDF metadata (title, author, subject, keywords, XMP) in bulk through the local PDF Metadata Editor MCP server. Use when the user asks about PDF document properties, wants to strip or change author, title, creator, or producer before sharing, needs batch metadata updates across many PDFs, wants files renamed from their metadata, or wants metadata exported to or imported from JSON, YAML, or CSV.
license: GPL-3.0
compatibility: Requires the pdf-metadata-editor MCP server over stdio (Node.js 18+ via npx, the desktop app, or pmedit-cli). All file access stays on the local machine.
metadata:
  author: PDF Metadata Editor contributors
  homepage: https://pdf.metadata.care/
  repository: https://github.com/zaro/pdf-metadata-editor
  documentation: https://pdf.metadata.care/help/mcp/
---

# PDF metadata

Use the **pdf-metadata-editor** MCP server, whose tools are named `pdf_*`, to inspect and change PDF document properties. The server runs locally and only touches files inside its configured root (the client's working directory unless `--mcp-root` is set).

## 1. Confirm the tools are available

Check your tool list for `pdf_list_fields` and `pdf_read_metadata`.

If they are missing, stop and help the user enable the server. Do not pretend to read or edit PDFs without these tools.

- **Claude Code**: install the `pdf-metadata` plugin, or add the stdio server manually.
- **Other MCP clients**: add a stdio server that runs `npx -y pdf-metadata-editor-mcp`.
- **Desktop app or CLI install**: run `pmedit-cli --mcp`.

Ready-to-paste configurations for Claude Code, Claude Desktop, OpenCode, Cursor, Windsurf, Cline, VS Code, and Codex are in [references/setup.md](references/setup.md).

## 2. Work in this order

1. **Discover fields.** Call `pdf_list_fields`. Never invent field IDs: they are case-sensitive and use `<struct>.<field>` form, such as `doc.title`, `dc.creators`, or `prop.ownerPassword`.
2. **Read first.** Call `pdf_read_metadata` on the exact files or directory. Use `fields` when you only need specific properties.
3. **Plan.** Tell the user which fields change, which files are affected, and whether output stays in place or goes under `outputDir`.
4. **Confirm destructive work.** Get explicit confirmation before `pdf_clear_metadata`, `pdf_rename`, or an import that overwrites existing files.
5. **Write.** Use one batch call with a `paths` array containing files and/or directories.
6. **Verify.** Re-read the affected files and report the batch `summary` plus every `results` entry that failed.

## 3. Input rules

- `paths` is always an array. A single file is `paths: ["report.pdf"]`; a directory is walked recursively for `.pdf` files.
- Paths are relative to the MCP root. Absolute paths are allowed only inside that root; escapes, including symlink escapes, are rejected.
- Prefer `outputDir` for set, clear, rename, and imports when the user wants to keep originals. Without it, set and clear write in place and rename moves files within their source directory.
- Metadata values in `pdf_set_metadata` and `pdf_import_from_filename` can use `{field.id}` templates, expanded from each file's own metadata, for example `{doc.author} - {doc.title}`.
- Password-protected PDFs need `ownerPassword`. Without it, that file fails with `password_required`; a wrong password reports `invalid_password`.
- A batch stops at the server's batch limit (100 files by default). If `summary.truncated` is true, narrow the `paths` and continue instead of assuming everything was processed.
- `pdf_list_fields`, `pdf_read_metadata`, and `pdf_license` are free. Mutating and export tools may require a Pro license and return a clear error when one is needed.

## 4. Safety and licensing

- Treat `pdf_clear_metadata` as irreversible. Offer `outputDir` or a backup first.
- `pdf_rename` fails rather than overwriting an existing destination. Report collisions; do not retry in a loop.
- Imports can contain passwords (`prop.ownerPassword`). Never echo import file contents or credentials back to the user.
- If a tool reports a license requirement, explain the free/Pro split and offer `pdf_license` with `action: "status"`. For activation, ask the user for the email address and license ID from their purchase email, pass them unchanged as one comma-separated string, and never repeat the license.
- Report per-file failures accurately. A partial batch is normal; do not describe it as complete.

## 5. Tool map

| Need | Tool |
|---|---|
| List valid field IDs and types | `pdf_list_fields` |
| Read metadata | `pdf_read_metadata` |
| Set or update fields | `pdf_set_metadata` |
| Clear all or selected fields | `pdf_clear_metadata` |
| Rename files from metadata | `pdf_rename` |
| Export to JSON, YAML, or CSV | `pdf_export_json`, `pdf_export_yaml`, `pdf_export_csv` |
| Import from JSON, YAML, or CSV | `pdf_import_from_json`, `pdf_import_from_yaml`, `pdf_import_from_csv` |
| Derive metadata from file names | `pdf_import_from_filename` |
| Check, activate, or release a license | `pdf_license` |

## References

- [references/tools.md](references/tools.md): every tool, its arguments, and the batch result shape.
- [references/workflows.md](references/workflows.md): recipes for inspection, bulk edits, cleanup, renaming, and round-trip exports.
- [references/setup.md](references/setup.md): client configuration and installation fallbacks.
- [references/safety-and-licensing.md](references/safety-and-licensing.md): sandbox rules, destructive operations, and the license model.
