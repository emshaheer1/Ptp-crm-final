"use client";

import { type ClipboardEvent, FormEvent, type KeyboardEvent, useRef, useState } from "react";
import { Eye, LockKeyhole, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatTableName } from "@/lib/display-text";

export function PinBoxes({
  value,
  onChange,
  idPrefix,
  autoFocus = false,
}: {
  value: string;
  onChange: (value: string) => void;
  idPrefix: string;
  autoFocus?: boolean;
}) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  function setDigit(index: number, rawValue: string) {
    const digit = rawValue.replace(/\D/g, "").slice(-1);
    if (!digit) return;

    const digits = value.split("");
    digits[index] = digit;
    const nextValue = digits.slice(0, 4).join("");
    onChange(nextValue);

    if (index < 3) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(
    index: number,
    event: KeyboardEvent<HTMLInputElement>,
  ) {
    if (event.key !== "Backspace") return;
    event.preventDefault();

    if (value[index]) {
      onChange(value.slice(0, index));
      inputRefs.current[index]?.focus();
      return;
    }

    if (index > 0) {
      onChange(value.slice(0, index - 1));
      inputRefs.current[index - 1]?.focus();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();
    const pasted = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 4);
    onChange(pasted);
    inputRefs.current[Math.min(pasted.length, 3)]?.focus();
  }

  return (
    <div
      className="flex gap-2"
      onPaste={handlePaste}
      aria-label="Four-digit PIN"
    >
      {[0, 1, 2, 3].map((index) => (
        <Input
          key={index}
          id={`${idPrefix}-${index}`}
          ref={(element) => {
            inputRefs.current[index] = element;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          maxLength={1}
          value={value[index] ?? ""}
          onChange={(event) => setDigit(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onFocus={(event) => event.currentTarget.select()}
          className="h-14 w-14 rounded-xl border-slate-200 bg-white px-0 text-center text-xl font-bold tabular-nums text-primary shadow-sm transition-all focus-visible:outline-none"
          aria-label={`PIN digit ${index + 1}`}
          autoFocus={autoFocus && index === 0}
        />
      ))}
    </div>
  );
}

export function ConfidentialDataViewButton({
  clientId,
  clientName,
}: {
  clientId: string;
  clientName: string;
}) {
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [value, setValue] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function close() {
    setOpen(false);
    setPin("");
    setValue(null);
    setError("");
    setLoading(false);
  }

  async function unlock(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    const response = await fetch(`/api/clients/${clientId}/confidential`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({ pin }),
    });
    const data = await response.json().catch(() => ({}));
    setLoading(false);

    if (response.ok) {
      setValue(typeof data.confidentialData === "string" ? data.confidentialData : "");
      setPin("");
      return;
    }

    setValue(null);
    setError(
      typeof data.error === "string"
        ? data.error
        : "Confidential data could not be opened.",
    );
  }

  return (
    <>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="text-primary"
        onClick={() => {
          setPin("");
          setValue(null);
          setError("");
          setLoading(false);
          setOpen(true);
        }}
        aria-label={`View confidential data for ${clientName}`}
        title="View confidential data"
      >
        <Eye className="h-4 w-4" />
      </Button>

      {open ? (
      <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && close()}>
        <DialogContent
          className={`overflow-hidden p-0 sm:max-w-md ${
            value === null
              ? "[&>button]:text-white [&>button]:ring-offset-primary"
              : "[&>button]:text-slate-500"
          }`}
        >
          {value === null ? (
            <>
              <div className="flex flex-col items-center bg-[#0f3d2c] px-6 pb-7 pt-8 text-center text-white">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-inset ring-white/20">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <DialogHeader className="items-center space-y-1.5 text-center sm:text-center">
                  <DialogTitle className="text-xl font-medium tracking-tight !text-white">
                    Secure Access
                  </DialogTitle>
                  <p className="text-sm leading-relaxed text-white/70">
                    View confidential data for{" "}
                    <span className="font-semibold text-white">
                      {formatTableName(clientName)}
                    </span>
                  </p>
                </DialogHeader>
              </div>

              <form onSubmit={unlock} className="space-y-6 px-6 py-6">
                <div className="space-y-3 text-center">
                  <Label
                    htmlFor={`confidential-view-${clientId}-0`}
                    className="text-sm font-semibold text-slate-800"
                  >
                    Enter your 4-digit PIN
                  </Label>
                  <div className="flex justify-center">
                    <PinBoxes
                      idPrefix={`confidential-view-${clientId}`}
                      value={pin}
                      onChange={setPin}
                      autoFocus
                    />
                  </div>
                  <p className="text-xs text-slate-500">
                    Each access attempt is securely recorded for audit purposes.
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-center text-sm font-medium text-red-700"
                  >
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <Button type="button" variant="outline" className="h-11" onClick={close}>
                    Cancel
                  </Button>
                  <Button type="submit" className="h-11" disabled={loading || pin.length !== 4}>
                    <LockKeyhole className="h-4 w-4" />
                    {loading ? "Verifying..." : "Unlock Data"}
                  </Button>
                </div>
              </form>
            </>
          ) : (
            <>
              <div className="border-b bg-slate-50 px-6 py-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <DialogHeader className="space-y-0.5 text-left">
                    <DialogTitle className="text-lg">Confidential Data</DialogTitle>
                    <p className="text-xs text-muted-foreground">
                      Securely unlocked for {formatTableName(clientName)}
                    </p>
                  </DialogHeader>
                </div>
              </div>
              <div className="space-y-5 px-6 py-6">
                <div className="min-h-32 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-sm leading-relaxed text-slate-700 shadow-inner">
                  {value || "No confidential data has been added."}
                </div>
                <Button type="button" className="h-11 w-full" onClick={close}>
                  Close Secure View
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
      ) : null}
    </>
  );
}
