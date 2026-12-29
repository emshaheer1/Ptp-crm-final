"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const STORAGE_KEY = "ptp-theme";

function applyTheme(theme: "light" | "glass") {
  if (theme === "glass") {
    document.documentElement.dataset.theme = "glass";
  } else {
    delete document.documentElement.dataset.theme;
  }
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Ignore private-mode storage failures.
  }
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "glass">("light");

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "glass" ? "glass" : "light");
  }, []);

  const isGlass = theme === "glass";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-pressed={isGlass}
      aria-label={isGlass ? "Switch to light theme" : "Switch to black theme"}
      title={isGlass ? "Light theme" : "Black theme"}
      className="theme-toggle h-10 w-10 rounded-md"
      onClick={() => {
        const next = isGlass ? "light" : "glass";
        applyTheme(next);
        setTheme(next);
      }}
    >
      {isGlass ? <Sun className="h-5 w-5 text-ink" /> : <Moon className="h-5 w-5 text-ink" />}
    </Button>
  );
}
