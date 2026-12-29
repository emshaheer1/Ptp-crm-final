"use client";

import { useState, type ReactNode } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TableSearchBar } from "@/components/ui/table-search";
import { downloadTablePdf, type PdfTableColumn } from "@/lib/export-table-pdf";
import { cn } from "@/lib/utils";

type PdfExportProps<T> = {
  title: string;
  pdfColumns: PdfTableColumn<T>[];
  pdfRows: T[];
  pdfFilename?: string;
  pdfLandscape?: boolean;
};

type TableToolbarProps<T> = PdfExportProps<T> & {
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  className?: string;
  extra?: ReactNode;
};

export function DownloadTablePdfButton<T>({
  title,
  pdfColumns,
  pdfRows,
  pdfFilename,
  pdfLandscape,
  className,
}: PdfExportProps<T> & { className?: string }) {
  const [exporting, setExporting] = useState(false);

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={cn(
        "table-toolbar-pdf shrink-0 border-[#1b5c40] bg-[#1b5c40] text-white shadow-none hover:border-[#164a34] hover:bg-[#164a34]",
        className,
      )}
      disabled={!Array.isArray(pdfRows) || pdfRows.length === 0 || exporting}
      onClick={() => {
        setExporting(true);
        void downloadTablePdf({
          title,
          filename: pdfFilename,
          columns: pdfColumns,
          rows: pdfRows,
          landscape: pdfLandscape,
        })
          .catch((error) => {
            console.error("PDF export failed:", error);
          })
          .finally(() => setExporting(false));
      }}
    >
      <Download className="mr-2 h-4 w-4" />
      Download PDF
    </Button>
  );
}

export function TableToolbar<T>({
  title,
  pdfColumns,
  pdfRows,
  pdfFilename,
  pdfLandscape,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search all fields...",
  className,
  extra,
}: TableToolbarProps<T>) {
  const showSearch = searchValue !== undefined && onSearchChange !== undefined;

  return (
    <div className="table-toolbar-wrap">
      <div
        className={cn(
          "flex flex-col gap-3 px-1 py-1 sm:flex-row sm:items-center",
          showSearch ? "sm:justify-between" : "sm:justify-end",
          className,
        )}
      >
        {showSearch && (
          <TableSearchBar
            value={searchValue}
            onChange={onSearchChange}
            placeholder={searchPlaceholder}
            className="max-w-md"
          />
        )}
        <div className="flex flex-wrap items-center gap-2">
          {extra}
          <DownloadTablePdfButton
            title={title}
            pdfColumns={pdfColumns}
            pdfRows={pdfRows}
            pdfFilename={pdfFilename}
            pdfLandscape={pdfLandscape}
          />
        </div>
      </div>
    </div>
  );
}
