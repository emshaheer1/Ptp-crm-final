"use client";

import { signIn } from "next-auth/react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useLayoutEffect, useState, Suspense } from "react";
import { CheckCircle2, Lock, ShieldCheck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LoadingSpinner } from "@/components/ui/loading";
import { prefetchClients, prefetchDashboard, prefetchRouteData } from "@/lib/prefetch-routes";
import { markBrowserSessionAuthenticated } from "@/lib/browser-session";
import { clearAppCache } from "@/lib/warm-app-cache";

type LoginPhase = "idle" | "submitting" | "preparing";

const PANEL_POINTS = [
  "Protected staff authentication",
  "Centralized client and tax workflow",
  "Real-time team coordination",
];

function WrittenPoints() {
  const [counts, setCounts] = useState([0, 0, 0]);
  const [active, setActive] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      setCounts(PANEL_POINTS.map((point) => point.length));
      setDone(true);
      return;
    }

    if (done) {
      const hold = window.setTimeout(() => {
        setCounts([0, 0, 0]);
        setActive(0);
        setDone(false);
      }, 2600);
      return () => window.clearTimeout(hold);
    }

    const text = PANEL_POINTS[active];
    if (counts[active] < text.length) {
      const tick = window.setTimeout(() => {
        setCounts((current) => {
          const next = [...current];
          next[active] += 1;
          return next;
        });
      }, 34);
      return () => window.clearTimeout(tick);
    }

    if (active < PANEL_POINTS.length - 1) {
      const nextLine = window.setTimeout(() => setActive((line) => line + 1), 320);
      return () => window.clearTimeout(nextLine);
    }

    const finish = window.setTimeout(() => setDone(true), 500);
    return () => window.clearTimeout(finish);
  }, [active, counts, done]);

  return (
    <ul className="mt-8 space-y-3.5">
      {PANEL_POINTS.map((item, index) => {
        const writing = index === active && !done;
        const iconOn = done || index <= active;
        return (
          <li key={item} className="flex min-h-5 items-center gap-3 text-[13px] text-white/80">
            <ShieldCheck
              className={`h-4 w-4 shrink-0 text-[#8fceb0] transition-opacity ${
                iconOn ? "opacity-100" : "opacity-0"
              }`}
            />
            <span>
              {item.slice(0, counts[index])}
              {writing ? <span className="login-write-caret" /> : null}
            </span>
          </li>
        );
      })}
      <style>{`
        .login-write-caret {
          display: inline-block;
          width: 1px;
          height: 0.9em;
          margin-left: 2px;
          background: #8fceb0;
          vertical-align: -1px;
          animation: login-write-caret 0.8s steps(1) infinite;
        }
        @keyframes login-write-caret {
          50% { opacity: 0; }
        }
        @media (prefers-reduced-motion: reduce) {
          .login-write-caret { animation: none; }
        }
      `}</style>
    </ul>
  );
}

function DeveloperCredit({
  className,
  linkClassName,
}: {
  className: string;
  linkClassName: string;
}) {
  return (
    <p className={className}>
      Developed by{" "}
      <a
        href="https://myportfolio.amplify.app/"
        target="_blank"
        rel="noopener noreferrer"
        className={linkClassName}
      >
        Muhammad Shaheer
      </a>
    </p>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") ?? "/";
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [phase, setPhase] = useState<LoginPhase>("idle");

  const isBusy = phase !== "idle";

  useLayoutEffect(() => {
    const root = document.documentElement;
    delete root.dataset.theme;
    return () => {
      try {
        if (localStorage.getItem("ptp-theme") === "glass") {
          root.dataset.theme = "glass";
        }
      } catch {
        // Ignore private-mode storage failures.
      }
    };
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setPhase("submitting");
    setError("");

    const result = await signIn("credentials", {
      username: username.trim().toLowerCase(),
      password,
      redirect: false,
    });

    if (result?.error) {
      setPhase("idle");
      setError("Invalid username or password.");
      return;
    }

    setPhase("preparing");
    clearAppCache();
    markBrowserSessionAuthenticated();
    if (callbackUrl === "/" || callbackUrl.startsWith("/?")) {
      prefetchDashboard();
      prefetchClients();
      prefetchRouteData("/chat");
    } else {
      prefetchRouteData(callbackUrl.split("?")[0] ?? callbackUrl);
    }
    router.push(callbackUrl);
  }

  return (
    <div className="login-screen relative flex min-h-screen bg-[#f3f4f6]">
      {/* Brand panel */}
      <aside className="hidden w-[46%] flex-col justify-between bg-black px-12 py-12 lg:flex xl:px-16">
        <Image
          src="/pta-logo.png"
          alt="Premium Tax Planners"
          width={148}
          height={74}
          className="rounded-sm"
          priority
        />

        <div className="max-w-[420px]">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-white/45">
            Client Relationship Management
          </p>
          <h1
            className="mt-3 whitespace-nowrap font-medium leading-none tracking-tight"
            style={{ color: "#ffffff", fontSize: "30px" }}
          >
            Premium Tax Planners
          </h1>
          <div className="mt-5 h-0.5 w-10 bg-[#1b5c40]" />
          <p className="mt-5 max-w-sm text-[14px] leading-relaxed text-white/70">
            Secure access to clients, deadlines, payroll, and workflow tools
            for the firm&apos;s day-to-day work.
          </p>
          <WrittenPoints />
        </div>

        <div>
          <p className="text-[12px] text-white/35">
            © {new Date().getFullYear()} Premium Tax Planners. All rights reserved.
          </p>
          <DeveloperCredit
            className="mt-1.5 text-[12px] text-white/35"
            linkClassName="font-medium text-white/70 underline-offset-2 hover:text-white hover:underline"
          />
        </div>
      </aside>

      {/* Form panel */}
      <main className="relative flex flex-1 flex-col justify-center bg-[#f3f4f6] px-6 py-12 sm:px-12 lg:px-16 xl:px-24">
        <div className="mx-auto w-full max-w-[400px]">
          {/* Mobile brand header */}
          <div className="mb-8 overflow-hidden rounded-2xl bg-black px-6 py-7 text-center lg:hidden">
            <Image
              src="/pta-logo.png"
              alt="Premium Tax Planners"
              width={112}
              height={56}
              className="mx-auto mb-4 rounded-sm"
              priority
            />
            <h1
              className="font-medium tracking-tight"
              style={{ color: "#ffffff", fontSize: "22px" }}
            >
              Premium Tax Planners
            </h1>
            <p className="mt-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-white/55">
              Client Relationship Management
            </p>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-[#e6e8ec] bg-white shadow-[0_24px_60px_rgb(0_0_0/0.08)]">
            <div className="h-1 bg-black" />
            <div className="p-7 sm:p-8">
            {isBusy && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-white/95 animate-fade-in">
                {phase === "preparing" ? (
                  <CheckCircle2 className="h-10 w-10 animate-fade-in text-success" />
                ) : (
                  <LoadingSpinner size="lg" />
                )}
                <p
                  className={
                    phase === "preparing"
                      ? "text-[14px] font-medium text-success"
                      : "text-[14px] font-medium text-slate-700"
                  }
                >
                  {phase === "preparing" ? "Signed in" : "Signing in..."}
                </p>
                {phase === "preparing" && (
                  <p className="text-xs text-slate-500">Opening your workspace...</p>
                )}
              </div>
            )}

            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-slate-400">
                Staff portal
              </p>
              <h2
                className="mt-1 font-medium tracking-tight"
                style={{ color: "#101828", fontSize: "26px", lineHeight: 1.15 }}
              >
                Sign in to CRM
              </h2>
            </div>
            <p className="mt-4 text-[13px] leading-relaxed text-slate-500">
              Enter your staff username and password to open the workspace.
            </p>

            <form onSubmit={handleSubmit} className="mt-7 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username" className="text-[12px] font-medium text-slate-600">
                  Username
                </Label>
                <div className="relative">
                  <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter username"
                    autoComplete="username"
                    required
                    disabled={isBusy}
                    className="h-11 rounded-lg border-[#e4e7ec] bg-[#f7f8fa] pl-10 text-[14px] shadow-none"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="password" className="text-[12px] font-medium text-slate-600">
                  Password
                </Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    autoComplete="current-password"
                    required
                    disabled={isBusy}
                    className="h-11 rounded-lg border-[#e4e7ec] bg-[#f7f8fa] pl-10 text-[14px] shadow-none"
                  />
                </div>
                <label htmlFor="show-password" className="flex items-center gap-2 pt-0.5 text-[12px] font-medium text-slate-600">
                  <input
                    id="show-password"
                    type="checkbox"
                    checked={showPassword}
                    onChange={(e) => setShowPassword(e.target.checked)}
                    disabled={isBusy}
                    className="h-3.5 w-3.5 rounded border-[#d0d5dd] accent-[#1b5c40]"
                  />
                  Show password
                </label>
              </div>
              {error && (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-[13px] text-destructive">
                  {error}
                </p>
              )}
              <Button
                type="submit"
                className="mt-1 h-11 w-full rounded-lg text-[14px] font-medium"
                disabled={isBusy}
              >
                {phase === "submitting" ? "Signing in..." : "Continue"}
              </Button>
            </form>

            <p className="mt-6 border-t border-[#eef0f3] pt-5 text-[12px] leading-relaxed text-slate-400">
              Authorized staff only. Contact an administrator if you need access.
            </p>
            </div>
          </div>

          <div className="mt-12 text-center lg:hidden">
            <p className="text-[12px] text-slate-400">
              © {new Date().getFullYear()} Premium Tax Planners
            </p>
            <DeveloperCredit
              className="mt-1.5 text-[12px] text-slate-400"
              linkClassName="font-medium text-[#1b5c40] underline-offset-2 hover:underline"
            />
          </div>
        </div>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
