"use client";

import { useEffect } from "react";

function isInspectShortcut(event: KeyboardEvent) {
  const key = event.key.toLowerCase();
  if (key === "f12") return true;
  if (event.ctrlKey && event.shiftKey && (key === "i" || key === "j" || key === "c")) {
    return true;
  }
  if (event.ctrlKey && key === "u") return true;
  if (event.metaKey && event.altKey && (key === "i" || key === "j" || key === "c")) {
    return true;
  }
  return false;
}

export function InspectGuard() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;

    function onContextMenu(event: MouseEvent) {
      event.preventDefault();
    }

    function onKeyDown(event: KeyboardEvent) {
      if (!isInspectShortcut(event)) return;
      event.preventDefault();
      event.stopPropagation();
    }

    document.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, []);

  return null;
}
