"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { PinInput, CLEAR_PIN_LENGTH } from "@/components/ui/pin-input";

export type ConfirmAction = "create" | "update" | "delete";

export type ConfirmOptions = {
  action?: ConfirmAction;
  title?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "destructive";
  requirePin?: boolean;
};

const ACTION_DEFAULTS: Record<
  ConfirmAction,
  Required<Pick<ConfirmOptions, "title" | "description" | "confirmLabel" | "variant">>
> = {
  create: {
    title: "Create record?",
    description: "Are you sure you want to create this record?",
    confirmLabel: "Create",
    variant: "default",
  },
  update: {
    title: "Save changes?",
    description: "Are you sure you want to save these changes?",
    confirmLabel: "Save",
    variant: "default",
  },
  delete: {
    title: "Delete record?",
    description: "This action cannot be undone.",
    confirmLabel: "Delete",
    variant: "destructive",
  },
};

type ConfirmFn = {
  (options: ConfirmOptions & { requirePin: true }): Promise<string | null>;
  (options?: ConfirmOptions): Promise<boolean>;
};

type ConfirmContextValue = {
  confirm: ConfirmFn;
};

const ConfirmContext = createContext<ConfirmContextValue | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<ConfirmOptions>({});
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [pinChecking, setPinChecking] = useState(false);
  const optionsRef = useRef<ConfirmOptions>({});
  const pinRef = useRef("");
  const resolveRef = useRef<((value: boolean | string | null) => void) | undefined>(
    undefined,
  );

  const confirm = useCallback((opts: ConfirmOptions = {}) => {
    return new Promise<boolean | string | null>((resolve) => {
      resolveRef.current = resolve;
      optionsRef.current = opts;
      pinRef.current = "";
      setOptions(opts);
      setPin("");
      setPinError("");
      setPinChecking(false);
      setOpen(true);
    });
  }, []) as ConfirmFn;

  function finish(result: boolean) {
    const requirePin = optionsRef.current.requirePin;
    const resolver = resolveRef.current;
    resolveRef.current = undefined;
    setOpen(false);
    setPinChecking(false);
    if (!resolver) return;
    if (requirePin) {
      resolver(result ? pinRef.current.trim() : null);
      return;
    }
    resolver(result);
  }

  async function handlePinConfirm() {
    const value = pinRef.current.trim();
    if (value.length !== CLEAR_PIN_LENGTH) {
      setPinError("Enter all 4 digits.");
      return;
    }

    setPinChecking(true);
    setPinError("");
    try {
      const res = await fetch("/api/clear-pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: value }),
      });
      if (!res.ok) {
        setPinError("Incorrect PIN.");
        pinRef.current = "";
        setPin("");
        return;
      }
      finish(true);
    } catch {
      setPinError("Could not verify PIN. Try again.");
    } finally {
      setPinChecking(false);
    }
  }

  const action = options.action ?? "update";
  const defaults = ACTION_DEFAULTS[action];
  const requirePin = !!options.requirePin;

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      <AlertDialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) finish(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{options.title ?? defaults.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {options.description ?? defaults.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {requirePin && (
            <div className="space-y-3">
              <Label className="block text-center">PIN</Label>
              <PinInput
                value={pin}
                disabled={pinChecking}
                error={!!pinError}
                autoFocus={open}
                onChange={(next) => {
                  pinRef.current = next;
                  setPin(next);
                  if (pinError) setPinError("");
                }}
                onComplete={() => {
                  if (!pinChecking) void handlePinConfirm();
                }}
              />
              {pinError ? (
                <p className="text-center text-sm text-red-600">{pinError}</p>
              ) : (
                <p className="text-center text-xs text-muted-foreground">
                  Enter the 4-digit PIN to confirm. This cannot be undone.
                </p>
              )}
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => finish(false)}>
              {options.cancelLabel ?? "Cancel"}
            </AlertDialogCancel>
            {requirePin ? (
              <Button
                type="button"
                variant="destructive"
                disabled={pinChecking}
                onClick={() => void handlePinConfirm()}
              >
                {pinChecking
                  ? "Checking…"
                  : (options.confirmLabel ?? defaults.confirmLabel)}
              </Button>
            ) : (
              <Button
                type="button"
                variant={(options.variant ?? defaults.variant) === "destructive" ? "destructive" : "default"}
                onClick={() => finish(true)}
              >
                {options.confirmLabel ?? defaults.confirmLabel}
              </Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) {
    throw new Error("useConfirm must be used within ConfirmProvider");
  }
  return context.confirm;
}
