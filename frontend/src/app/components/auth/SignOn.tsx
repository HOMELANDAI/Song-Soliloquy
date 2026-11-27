import { useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Logo } from "../shell/Logo";
import { ThemeToggle } from "../theme/ThemeToggle";
import { Button } from "../ui/button";
import { Input } from "../ui/input";

interface SignOnProps {
  signIn: (email: string, password: string) => Promise<void>;
  continueAsGuest: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
}

/** Entry presentation for the verified session provider. Callbacks must resolve only on success. */
export function SignOn({ signIn, continueAsGuest, requestPasswordReset }: SignOnProps) {
  const [screen, setScreen] = useState<"sign-in" | "recover" | "check-email">("sign-in");
  const [email, setEmail] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const goTo = (next: typeof screen) => {
    setError("");
    setPasswordVisible(false);
    setScreen(next);
  };

  const perform = async (action: () => Promise<void>, failure: string) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch {
      setError(failure);
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (screen === "sign-in") {
      const password = new FormData(event.currentTarget).get("password");
      if (typeof password === "string") {
        void perform(() => signIn(email.trim(), password), "Sign-in failed. Check your credentials and try again.");
      }
    } else {
      void perform(async () => {
        await requestPasswordReset(email.trim());
        goTo("check-email");
      }, "The reset request couldn’t be completed. Try again later.");
    }
  };

  const title = screen === "sign-in" ? "Sign in" : screen === "recover" ? "Forgot password?" : "Check your email";
  return (
    <main className="min-h-screen bg-background px-4 py-6 text-offwhite sm:px-8">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
        <Logo />
        <ThemeToggle />
      </header>
      <div className="mx-auto mt-10 grid max-w-5xl items-center gap-8 md:mt-20 md:grid-cols-[1fr_minmax(0,440px)]">
        <p className="hidden font-display text-5xl leading-tight md:block">Explore the writing.<br />Uncover the craft.</p>
        <section aria-labelledby="sign-on-title" className="min-w-0 rounded-2xl border border-white/10 bg-card/80 p-5 sm:p-8">
          <h1 id="sign-on-title" className="font-display text-4xl">{title}</h1>
          {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
          {screen === "check-email" ? (
            <div className="mt-4 space-y-4">
              <p role="status" className="text-sm text-smoke">If the address is registered, check your inbox and spam folder for a reset link.</p>
              <Button type="button" variant="outline" onClick={() => goTo("recover")}>Request another link</Button>
            </div>
          ) : (
            <form key={screen} className="mt-5 space-y-4" onSubmit={submit} aria-busy={busy}>
              <label className="block space-y-1">
                <span className="text-sm">Email address</span>
                <Input type="email" name="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} disabled={busy} />
              </label>
              {screen === "sign-in" && (
                <div className="space-y-1">
                  <label htmlFor="sign-on-password" className="text-sm">Password</label>
                  <div className="relative">
                    <Input id="sign-on-password" name="password" type={passwordVisible ? "text" : "password"} autoComplete="current-password" required disabled={busy} className="pr-12" />
                    <Button type="button" variant="ghost" size="icon" disabled={busy} className="absolute right-0 top-0" aria-label={passwordVisible ? "Hide password" : "Show password"} onClick={() => setPasswordVisible((visible) => !visible)}>
                      {passwordVisible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                    </Button>
                  </div>
                </div>
              )}
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? "Please wait…" : screen === "sign-in" ? "Sign in" : "Send reset link"}
              </Button>
            </form>
          )}
          {screen === "sign-in" ? (
            <div className="mt-4 space-y-4">
              <Button type="button" variant="link" disabled={busy} onClick={() => goTo("recover")}>Forgot password?</Button>
              <div className="border-t border-white/10 pt-4">
                <Button type="button" variant="outline" disabled={busy} className="w-full" onClick={() => void perform(continueAsGuest, "The guest session couldn’t be started. Try again.")}>Continue as Guest</Button>
                <p className="mt-2 text-sm text-smoke">Guest work lasts until you leave or reload. Export anything you want to keep.</p>
              </div>
            </div>
          ) : (
            <Button type="button" variant="link" className="mt-4" disabled={busy} onClick={() => goTo("sign-in")}>Back to sign in</Button>
          )}
        </section>
      </div>
    </main>
  );
}
