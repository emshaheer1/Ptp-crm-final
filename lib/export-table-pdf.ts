"use client";

import { APP_TIMEZONE } from "@/lib/timezone";

export type PdfTableColumn<T> = {
  header: string;
  cell: (row: T) => string;
};

type DownloadTablePdfOptions<T> = {
  title: string;
  filename?: string;
  columns: PdfTableColumn<T>[];
  rows: T[];
  landscape?: boolean;
};

function sanitizeFilename(name: string) {
  return name
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .toLowerCase();
}

export async function downloadTablePdf<T>({
  title,
  filename,
  columns,
  rows,
  landscape,
}: DownloadTablePdfOptions<T>) {
  const [jsPdfMod, autoTableMod] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const jsPDF = jsPdfMod.default;
  const autoTable = autoTableMod.default ?? autoTableMod.autoTable;

  const useLandscape = landscape ?? columns.length > 5;
  const doc = new jsPDF({
    orientation: useLandscape ? "landscape" : "portrait",
    unit: "mm",
    format: "a4",
  });

  const generatedAt = new Date().toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: APP_TIMEZONE,
  });

  doc.setFontSize(16);
  doc.text(title, 14, 15);
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(
    `Generated ${generatedAt} — ${rows.length} record${rows.length === 1 ? "" : "s"}`,
    14,
    21,
  );
  doc.setTextColor(0);

  autoTable(doc, {
    head: [columns.map((column) => column.header)],
    body: rows.map((row) => columns.map((column) => column.cell(row))),
    startY: 26,
    styles: { fontSize: 8, cellPadding: 2, overflow: "linebreak" },
    headStyles: { fillColor: [27, 94, 32], textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 10, right: 10 },
  });

  doc.save(`${sanitizeFilename(filename ?? title)}.pdf`);
}
