# Workflows

Use these recipes as starting points. Always read first and confirm destructive steps with the user.

## Inspect a folder

```json
{ "paths": ["docs"], "fields": ["doc.title", "doc.author", "dc.creators", "doc.keywords"] }
```

Report populated values per file, note files with missing titles, and mention the total. Do not dump every field unless the user asks.

## Normalize a field across a set

```json
{
  "paths": ["docs"],
  "metadata": { "doc.creator": "Acme Publishing", "doc.producer": "Acme Layout 2.0" },
  "outputDir": "normalized"
}
```

Use `outputDir` when the user wants to compare before replacing originals. After the call, re-read a sample and report the batch summary.

## Derive values from other fields

```json
{
  "paths": ["docs"],
  "metadata": {
    "doc.title": "{doc.author} - report",
    "doc.keywords": "{doc.subject}"
  },
  "outputDir": "templated"
}
```

Templates are expanded per file. If a referenced field is empty, the placeholder resolves empty; warn the user rather than assuming the result is correct.

## Strip personal or tooling metadata before sharing

1. Read `doc.author`, `doc.creator`, `doc.producer`, `dc.creators`, `basic.creatorTool`, and `rights.*`.
2. Confirm exactly which fields to remove.
3. Write to a new directory so originals remain intact:

```json
{
  "paths": ["docs"],
  "fields": ["doc.author", "doc.creator", "doc.producer", "dc.creators", "basic.creatorTool"],
  "outputDir": "shared"
}
```

Use `pdf_clear_metadata` for this step; it is destructive, so never run it against originals without confirmation. To remove absolutely everything, pass `fields: ["all"]`.

## Rename from metadata

```json
{
  "paths": ["docs"],
  "template": "{doc.author} - {doc.title}.pdf",
  "outputDir": "renamed"
}
```

Before renaming, read the fields used by the template. Warn about:

- missing values that produce names like ` - .pdf`
- characters that are invalid on the user's platform (`/`, `\`, `:`)
- duplicate destinations, which are reported as collisions rather than overwritten

Without `outputDir`, files move within their current directory. Make that clear before running it.

## Export a metadata catalog

```json
{
  "paths": ["docs"],
  "fields": ["doc.title", "doc.author", "dc.creators", "doc.keywords", "file.fullPath"],
  "outputDir": "exports",
  "outputFile": "catalog",
  "perFileExport": false,
  "relativePaths": false
}
```

Use `relativePaths: false` when the export will be imported from a different directory. Report the returned `outputs` paths.

## Import corrections

```json
{
  "importPaths": ["exports/catalog.json"],
  "outputDir": "corrected"
}
```

The import format must match the file extension. Each record needs `file.fullPath`; relative paths resolve against the import file's directory. Read the imported files afterwards and report both parse failures and per-PDF failures.

For a round trip, export and import with the same `relativePaths` setting and keep the export beside the inputs unless you use absolute paths.

## Extract metadata from file names

```json
{
  "paths": ["incoming"],
  "template": "{doc.author} - {doc.title}",
  "outputDir": "tagged"
}
```

The template describes how to split the existing file name. Read the result to confirm the split was sensible; rename ambiguous files first if the user agrees.

## Password-protected PDFs

Add the owner password to any read or write call:

```json
{ "paths": ["protected.pdf"], "ownerPassword": "secret" }
```

For a mixed batch, process unprotected and protected files separately so one wrong password does not obscure the rest. Import records can carry `prop.ownerPassword` individually.

## Large folders

If `summary.truncated` is `true`, the batch limit was reached. Split by subdirectory or by a smaller `paths` list and continue. Never claim a folder is fully processed when the summary is truncated.
