"use client";

import { useEffect } from "react";

/** Clears text selection when the user scrolls so drag-scroll doesn't keep highlighting. */
export function ClearSelectionOnScroll() {
  useEffect(() => {
    function clearSelection() {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || selection.rangeCount === 0) return;
      selection.removeAllRanges();
    }

    document.addEventListener("scroll", clearSelection, true);
    return () => document.removeEventListener("scroll", clearSelection, true);
  }, []);

  return null;
}
