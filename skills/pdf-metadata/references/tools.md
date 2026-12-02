# MCP tool reference

All tools are batch-oriented and use paths relative to the server's MCP root. Every file operation returns one result per PDF, so a single failure does not abort the rest of the batch.

## Contents

- [pdf_list_fields](#pdf_list_fields)
- [pdf_read_metadata](#pdf_read_metadata)
- [pdf_set_metadata](#pdf_set_metadata)
- [pdf_clear_metadata](#pdf_clear_metadata)
- [pdf_rename](#pdf_rename)
- [pdf_export_json / pdf_export_yaml / pdf_export_csv](#pdf_export_json--pdf_export_yaml--pdf_export_csv)
- [pdf_import_from_json / pdf_import_from_yaml / pdf_import_from_csv](#pdf_import_from_json--pdf_import_from_yaml--pdf_import_from_csv)
- [pdf_import_from_filename](#pdf_import_from_filename)
- [pdf_license](#pdf_license)
- [Batch result shape](#batch-result-shape)
- [Common errors](#common-errors)

## pdf_list_fields

Lists every metadata field ID with its data type, whether it is a list, and whether it is writable.

Arguments: none.

Call this first. Field IDs are case-sensitive and grouped by struct prefix:

- `doc.*` — document information dictionary (title, author, subject, keywords, creator, producer, dates)
- `dc.*` — XMP Dublin Core (title, description, creators, contributors, subjects, languages, rights)
- `basic.*` — XMP Basic (creatorTool, createDate, modifyDate, label, nickname)
- `pdf.*` — XMP PDF (producer, keywords, pdfVersion, trapped)
- `rights.*` — XMP Rights (certificate, owner, usageTerms, webStatement)
- `viewer.*` — viewer preferences (page layout, page mode, print scaling)
- `prop.*` — file properties and import settings (fullPath, ownerPassword)
- `file.*` — read-only file facts (name, fullPath, size, dates)

Read-only fields are rejected by write tools.

## pdf_read_metadata

Reads metadata from files and/or directories.

| Argument | Required | Notes |
|---|---|---|
| `paths` | yes | Array of PDF files and/or directories. Directories are searched recursively. |
| `fields` | no | Subset of field IDs. Omit for populated fields only. |
| `ownerPassword` | no | Opens encrypted PDFs. |

Returns a batch result whose `results[].fields` is a map of field IDs to values, plus `results[].file` with file facts.

## pdf_set_metadata

Sets or updates fields. Only supplied fields change; all other metadata is preserved.

| Argument | Required | Notes |
|---|---|---|
| `paths` | yes | Files and/or directories. |
| `metadata` | yes | Non-empty object mapping field IDs to values. |
| `outputDir` | no | Writes beneath this directory instead of in place, preserving subdirectories. |
| `ownerPassword` | no | Opens encrypted PDFs. |

Values support `{field.id}` templates expanded from each file's own metadata, for example:

```json
{
  "paths": ["docs"],
  "metadata": {
    "doc.title": "{doc.author} - report",
    "doc.keywords": "quarterly, internal",
    "dc.creators": ["Jane Doe"]
  },
  "outputDir": "out"
}
```

List-valued fields accept arrays (for example `dc.creators`, `dc.subjects`); scalar fields accept strings.

## pdf_clear_metadata

Clears all metadata or selected fields.

| Argument | Required | Notes |
|---|---|---|
| `paths` | yes | Files and/or directories. |
| `fields` | no | Field IDs to clear. Defaults to `["all"]`. |
| `outputDir` | no | Writes beneath this directory instead of in place. |
| `ownerPassword` | no | Opens encrypted PDFs. |

This is destructive. Prefer `outputDir` or a backup, and confirm with the user first.

## pdf_rename

Renames each PDF from a metadata template.

| Argument | Required | Notes |
|---|---|---|
| `paths` | yes | Files and/or directories. |
| `template` | yes | Destination file name template, for example `{doc.author} - {doc.title}.pdf`. |
| `outputDir` | no | Copies beneath this directory. Without it, files move within their source directory. |
| `ownerPassword` | no | Opens encrypted PDFs. |

The destination must not already exist; collisions are reported per file rather than overwritten. Keep a `.pdf` suffix in the template unless the user explicitly wants another extension.

## pdf_export_json / pdf_export_yaml / pdf_export_csv

Exports metadata to a file. All three take the same arguments.

| Argument | Required | Notes |
|---|---|---|
| `paths` | yes | Files and/or directories. |
| `fields` | no | Field IDs to export. Defaults to all readable, non-secret fields; `file.fullPath` is always included. |
| `outputDir` | no | Defaults to the input directory. |
| `outputFile` | no | Base name, default `metadata-export`. Do not include directories or the extension. |
| `perFileExport` | no | `true` writes one file per PDF; default `false` writes one aggregate file. |
| `relativePaths` | no | `true` (default) stores `file.fullPath` relative to the input directory; `false` stores absolute paths. |
| `ownerPassword` | no | Opens encrypted PDFs. |

Returns the normal batch result plus an `outputs` array of generated files.

Round-trip tip: if the export lives in a custom `outputDir`, use `relativePaths: false` or keep the export beside the inputs. Relative paths are based on the input directory, not the export directory.

## pdf_import_from_json / pdf_import_from_yaml / pdf_import_from_csv

Imports records from export files.

| Argument | Required | Notes |
|---|---|---|
| `importPaths` | yes | Import files and/or directories; extension must match the tool (`json`, `yaml`, `csv`). |
| `outputDir` | no | Writes beneath this directory instead of in place. |
| `ownerPassword` | no | Used when a record has no `prop.ownerPassword`. |

Rules:

- Each record must contain `file.fullPath`.
- Relative PDF paths resolve against the import file's directory.
- With `outputDir`, relative paths keep their subdirectories; absolute paths outside the import directory are flattened to the file name.
- A record's `prop.ownerPassword` opens that PDF and overrides the top-level `ownerPassword`.
- Treat import files as sensitive: they may contain passwords.

Returns a batch result where each entry has `source` (the import file), `input` (the referenced PDF), and the normal `ok`, `output`, `fields`, `warnings`, and `error` members.

## pdf_import_from_filename

Writes metadata extracted from each PDF's own file name.

| Argument | Required | Notes |
|---|---|---|
| `paths` | yes | Files and/or directories. |
| `template` | yes | Extract template, for example `{doc.author} - {doc.title}`. |
| `outputDir` | no | Writes beneath this directory instead of in place. |
| `ownerPassword` | no | Opens encrypted PDFs. |

The template describes how the existing file name is split into fields. Check the parsed values with a read afterwards; ambiguous file names can produce unexpected results.

## pdf_license

Checks, activates, or releases the Pro license.

| Argument | Required | Notes |
|---|---|---|
| `action` | no | `status` (default), `activate`, or `release`. |
| `license` | for activate | Email address and license ID from the purchase email as one comma-separated string. Pass unchanged. Never invent or repeat it. |

`status` and `release` do not need a license. Activation contacts the license server and binds to the current computer.

## Batch result shape

Write, export, read, and import tools return:

```json
{
  "summary": { "total": 2, "succeeded": 1, "failed": 1, "truncated": false },
  "results": [
    { "input": "docs/a.pdf", "output": "out/a.pdf", "ok": true, "action": "updated" },
    {
      "input": "docs/b.pdf",
      "ok": false,
      "error": {
        "code": "password_required",
        "message": "This PDF is password-protected. Retry with the ownerPassword argument."
      }
    }
  ]
}
```

- `summary.truncated: true` means the batch limit was reached. Narrow the input and continue.
- The tool call itself is only marked as an error when the request is invalid or every file failed.
- Always surface failed entries and their `error.code`.

## Common errors

| Code | Meaning | Next step |
|---|---|---|
| `password_required` | Encrypted PDF without a password. | Ask for the owner password and retry that file. |
| `invalid_password` | The supplied password did not open the PDF. | Ask the user to confirm the password; do not loop. |
| `invalid_argument` | Missing or wrongly typed argument. | Re-check the schema; `paths` and `metadata` must be non-empty. |
| `license_required` | The operation needs a Pro license. | Explain the split and offer `pdf_license` with `status`. |
| `path_outside_root` | A path escaped the MCP root. | Use a path inside the configured root or ask the user to change `--mcp-root`. |
