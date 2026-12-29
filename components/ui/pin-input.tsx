"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export const CLEAR_PIN_LENGTH = 4;

type PinInputProps = {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  disabled?: boolean;
  error?: boolean;
  autoFocus?: boolean;
};

export function PinInput({
  value,
  onChange,
  onComplete,
  disabled,
  error,
  autoFocus = true,
}: PinInputProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: CLEAR_PIN_LENGTH }, (_, i) => value[i] ?? "");

  function focusAt(index: number) {
    const next = Math.max(0, Math.min(CLEAR_PIN_LENGTH - 1, index));
    inputsRef.current[next]?.focus();
    inputsRef.current[next]?.select();
  }

  useEffect(() => {
    if (!autoFocus) return;
    if (value.length === 0) focusAt(0);
  }, [autoFocus, value]);

  function commit(next: string) {
    const pin = next.replace(/\D/g, "").slice(0, CLEAR_PIN_LENGTH);
    onChange(pin);
    if (pin.length === CLEAR_PIN_LENGTH) onComplete?.(pin);
  }

  return (
    <div className="flex justify-center gap-3" role="group" aria-label="PIN">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputsRef.current[index] = el;
          }}
          id={index === 0 ? "clear-data-pin" : undefined}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label={`PIN digit ${index + 1}`}
          maxLength={1}
          disabled={disabled}
          value={digit}
          className={cn(
            "h-12 w-12 rounded-md border bg-card text-center text-xl font-semibold text-ink shadow-sm transition-colors",
            "focus-visible:outline-none",
            error ? "border-red-500" : "border-border",
            disabled && "cursor-not-allowed opacity-50",
          )}
          onChange={(e) => {
            const raw = e.target.value.replace(/\D/g, "");
            if (!raw) {
              const next = digits.slice();
              next[index] = "";
              commit(next.join(""));
              return;
            }
            if (raw.length > 1) {
              commit(raw);
              focusAt(Math.min(raw.length, CLEAR_PIN_LENGTH) - 1);
              return;
            }
            const next = digits.slice();
            next[index] = raw[0];
            commit(next.join(""));
            if (index < CLEAR_PIN_LENGTH - 1) focusAt(index + 1);
          }}
          onKeyDown={(e) => {
            if (e.key === "Backspace") {
              e.preventDefault();
              if (digit) {
                const next = digits.slice();
                next[index] = "";
                commit(next.join(""));
                return;
              }
              if (index > 0) {
                const next = digits.slice();
                next[index - 1] = "";
                commit(next.join(""));
                focusAt(index - 1);
              }
              return;
            }
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              focusAt(index - 1);
            }
            if (e.key === "ArrowRight") {
              e.preventDefault();
              focusAt(index + 1);
            }
          }}
          onFocus={(e) => e.target.select()}
          onPaste={(e) => {
            e.preventDefault();
            const pasted = e.clipboardData
              .getData("text")
              .replace(/\D/g, "")
              .slice(0, CLEAR_PIN_LENGTH);
            if (!pasted) return;
            commit(pasted);
            focusAt(Math.min(pasted.length, CLEAR_PIN_LENGTH) - 1);
          }}
        />
      ))}
    </div>
  );
}
