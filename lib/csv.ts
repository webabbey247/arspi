function escapeCell(value: unknown): string {
  if (value === null || value === undefined) return ""
  const str = String(value)
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`
  return str
}

/** Download a table as CSV: escaped cells, CRLF lines and a BOM so Excel
 *  reads UTF-8 names correctly. */
export function downloadCsvRows(filename: string, header: string[], rows: unknown[][]) {
  const lines = [header, ...rows].map((row) => row.map(escapeCell).join(","))
  const csv = "﻿" + lines.join("\r\n")

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/** Column-described variant: one `{ header, value }` per column. */
export function downloadCsv<T>(
  filename: string,
  columns: Array<{ header: string; value: (row: T) => unknown }>,
  rows: T[],
) {
  downloadCsvRows(
    filename,
    columns.map((column) => column.header),
    rows.map((row) => columns.map((column) => column.value(row))),
  )
}

/** "programs-2026-12-12.csv" */
export function datedCsvName(prefix: string): string {
  return `${prefix}-${new Date().toISOString().slice(0, 10)}.csv`
}
