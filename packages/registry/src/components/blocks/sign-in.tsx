"use client";

import * as React from "react";
import { Alert } from "@/registry/components/alert";
import { Button } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { Checkbox } from "@/registry/components/checkbox";
import { Divider } from "@/registry/components/divider";
import { CircularProgress } from "@/registry/components/progress";
import { Shape } from "@/registry/components/shape";
import { TextField } from "@/registry/components/text-field";
import { cn } from "@/registry/lib/utils";

/*
 * Sign-in block: a ready-to-use Material 3 Expressive authentication screen
 * with password and magic-link modes, social OAuth actions, passkey support,
 * accessible inline validation, and a tonal expressive brand panel.
 *
 * Drop it straight onto a `/sign-in` route and wire `onSubmit`, `onMagicLink`
 * and `onOAuth` to your auth provider. When handlers are omitted, the block
 * simulates a realistic sign-in flow so you can preview every state live.
 */

export type SignInMode = "password" | "magic-link";
export type OAuthProvider = "google" | "github";

export interface SignInValues {
  email: string;
  password: string;
  remember: boolean;
}

export interface SignInBlockProps {
  /** Brand name shown in the lockup and default side panel. */
  brandName?: string;
  /** Replace the default Expressive shape mark with your own logo. */
  brandMark?: React.ReactNode;
  title?: string;
  subtitle?: string;
  defaultMode?: SignInMode;
  showOAuth?: boolean;
  showPasskey?: boolean;
  /** Called on password sign-in. Throw an Error to display its message inline. */
  onSubmit?: (values: SignInValues) => void | Promise<void>;
  /** Called when requesting a passwordless magic link. */
  onMagicLink?: (email: string) => void | Promise<void>;
  onOAuth?: (provider: OAuthProvider) => void | Promise<void>;
  onPasskey?: () => void | Promise<void>;
  forgotPasswordHref?: string;
  onForgotPassword?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  signUpHref?: string;
  onSignUp?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  /** External server error message to display above the form. */
  error?: string | null;
  /** Replace the right-hand expressive brand panel, or pass `null` for a centered card layout. */
  aside?: React.ReactNode | null;
  className?: string;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4.5">
      <path d="M12.24 10.29v3.55h4.96c-.21 1.14-.86 2.11-1.83 2.75l2.96 2.3c1.73-1.59 2.72-3.94 2.72-6.72 0-.65-.06-1.28-.17-1.88h-8.64Zm-.24 9.96c2.43 0 4.47-.8 5.96-2.18l-2.96-2.3c-.81.55-1.85.88-3 .88-2.31 0-4.27-1.56-4.97-3.66H3.97v2.37A9 9 0 0 0 12 20.25Zm-4.97-7.26a5.4 5.4 0 0 1 0-3.48V7.14H3.97a9 9 0 0 0 0 8.22l3.06-2.37ZM12 7.35c1.32 0 2.51.45 3.45 1.35l2.58-2.58C16.46 4.66 14.43 3.75 12 3.75a9 9 0 0 0-8.03 4.89l3.06 2.37c.7-2.1 2.66-3.66 4.97-3.66Z" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4.5">
      <path d="M12 2C6.48 2 2 6.59 2 12.25c0 4.53 2.87 8.37 6.84 9.73.5.09.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.89 1.57 2.34 1.12 2.91.85.09-.66.35-1.12.63-1.38-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.28 2.75 1.05a9.36 9.36 0 0 1 5 0c1.91-1.33 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.81-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.59.69.49A10.26 10.26 0 0 0 22 12.25C22 6.59 17.52 2 12 2Z" />
    </svg>
  );
}

function PasskeyIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4.5">
      <circle cx="8" cy="15" r="4" />
      <path d="M10.85 12.15 19 4" />
      <path d="m18 5 2 2" />
      <path d="m15 8 2 2" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-4">
      <path d="M9.55 17.65 4.2 12.3l1.43-1.4 3.92 3.92 8.82-8.82 1.43 1.4Z" />
    </svg>
  );
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SECURITY_HIGHLIGHTS = [
  "Hardware passkeys & WebAuthn built in",
  "SAML 2.0 SSO with automatic workspace routing",
  "Per-device session controls & live audit trail",
];

function DefaultAside({ brandName }: { brandName: string }) {
  return (
    <div className="relative isolate flex h-full min-h-[28rem] flex-col justify-between overflow-hidden rounded-shape-extra-large bg-primary-container p-8 text-on-primary-container lg:p-10">
      {/* Expressive geometric field derived purely from the active seed palette */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <Shape name="soft-burst" className="absolute -top-20 -right-16 size-72 text-primary/14" />
        <Shape name="cookie-9" className="absolute right-8 bottom-24 size-36 text-tertiary/16" />
        <Shape name="clover-4" className="absolute -bottom-14 -left-12 size-56 text-on-primary-container/8" />
      </div>

      <div className="flex items-center gap-2.5">
        <span className="inline-flex items-center gap-2 rounded-shape-full bg-surface/80 px-3 py-1 text-label-medium text-on-surface backdrop-blur-xs">
          <Shape name="flower" className="size-3.5 text-primary" />
          Workspace access
        </span>
      </div>

      <div className="my-8 flex flex-col gap-5">
        <h3 className="font-display text-headline-large leading-[1.05] font-bold tracking-tight text-balance">
          Pick up right where your team left off.
        </h3>
        <p className="max-w-sm text-body-large text-pretty opacity-85">
          {brandName} keeps your design tokens, active threads and deployments synced across every device.
        </p>

        <ul className="mt-2 flex flex-col gap-3">
          {SECURITY_HIGHLIGHTS.map((item) => (
            <li key={item} className="flex items-center gap-3 text-body-medium">
              <span className="grid size-6 shrink-0 place-items-center rounded-shape-full bg-primary text-on-primary">
                <CheckIcon />
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-center justify-between gap-4 border-t border-on-primary-container/15 pt-5 text-body-small opacity-80">
        <span>SOC 2 Type II · End-to-end TLS</span>
        <span className="font-mono text-label-small uppercase tracking-[0.08em]">99.99% uptime</span>
      </div>
    </div>
  );
}

export function SignInBlock({
  brandName = "Expressive",
  brandMark,
  title = "Sign in to your workspace",
  subtitle = "Use your work email and password, or request a one-time link.",
  defaultMode = "password",
  showOAuth = true,
  showPasskey = true,
  onSubmit,
  onMagicLink,
  onOAuth,
  onPasskey,
  forgotPasswordHref = "#forgot-password",
  onForgotPassword,
  signUpHref = "#sign-up",
  onSignUp,
  error: externalError,
  aside,
  className,
}: SignInBlockProps) {
  const [mode, setMode] = React.useState<SignInMode>(defaultMode);
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [remember, setRemember] = React.useState(true);
  const [fieldErrors, setFieldErrors] = React.useState<{ email?: string; password?: string }>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState<null | "form" | OAuthProvider | "passkey">(null);
  const [statusMessage, setStatusMessage] = React.useState<{ title: string; body: string } | null>(null);

  const emailRef = React.useRef<HTMLInputElement>(null);
  const passwordRef = React.useRef<HTMLInputElement>(null);

  const activeError = externalError ?? submitError;
  const showAside = aside !== null;

  const resetFeedback = () => {
    setSubmitError(null);
    setStatusMessage(null);
  };

  const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    resetFeedback();

    const trimmedEmail = email.trim();
    const nextErrors: { email?: string; password?: string } = {};

    if (!trimmedEmail) {
      nextErrors.email = "Enter your email address.";
    } else if (!EMAIL_RE.test(trimmedEmail)) {
      nextErrors.email = "Use a valid email format, like name@company.com.";
    }

    if (mode === "password" && !password) {
      nextErrors.password = "Enter your password to continue.";
    }

    setFieldErrors(nextErrors);
    if (nextErrors.email) {
      emailRef.current?.focus();
      return;
    }
    if (nextErrors.password) {
      passwordRef.current?.focus();
      return;
    }

    setPending("form");
    try {
      if (mode === "magic-link") {
        if (onMagicLink) {
          await onMagicLink(trimmedEmail);
        } else {
          await new Promise((resolve) => setTimeout(resolve, 650));
        }
        setStatusMessage({
          title: "Magic link sent",
          body: `Check ${trimmedEmail} for a one-time sign-in link. It expires in 15 minutes.`,
        });
      } else {
        if (onSubmit) {
          await onSubmit({ email: trimmedEmail, password, remember });
        } else {
          await new Promise((resolve) => setTimeout(resolve, 650));
        }
        setStatusMessage({
          title: "Signed in",
          body: `Welcome back, ${trimmedEmail}. Redirecting to your workspace…`,
        });
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not sign in. Check your credentials and try again.");
    } finally {
      setPending(null);
    }
  };

  const handleOAuthClick = async (provider: OAuthProvider) => {
    resetFeedback();
    setPending(provider);
    try {
      if (onOAuth) {
        await onOAuth(provider);
      } else {
        await new Promise((resolve) => setTimeout(resolve, 550));
        setStatusMessage({
          title: `Connected with ${provider === "google" ? "Google" : "GitHub"}`,
          body: "OAuth callback verified. Wire `onOAuth` to connect your auth provider.",
        });
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "OAuth sign-in failed. Please try again.");
    } finally {
      setPending(null);
    }
  };

  const handlePasskeyClick = async () => {
    resetFeedback();
    setPending("passkey");
    try {
      if (onPasskey) {
        await onPasskey();
      } else {
        await new Promise((resolve) => setTimeout(resolve, 550));
        setStatusMessage({
          title: "Passkey prompt ready",
          body: "Wire `onPasskey` to invoke WebAuthn `navigator.credentials.get()`.",
        });
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Passkey verification was cancelled.");
    } finally {
      setPending(null);
    }
  };

  const formColumn = (
    <div className="mx-auto flex w-full max-w-md flex-col justify-center gap-6 px-5 py-8 sm:px-8 sm:py-12">
      {/* Brand lockup */}
      <div className="flex items-center gap-2.5">
        {brandMark ?? (
          <span className="grid size-9 place-items-center rounded-shape-medium bg-primary-container text-on-primary-container">
            <Shape name="flower" className="size-5" />
          </span>
        )}
        <span className="font-display text-title-large font-semibold tracking-tight text-on-surface">{brandName}</span>
      </div>

      {/* Heading */}
      <div className="flex flex-col gap-1.5">
        <h2 className="font-display text-headline-medium font-bold tracking-tight text-balance text-on-surface">{title}</h2>
        <p className="text-body-medium text-pretty text-on-surface-variant">{subtitle}</p>
      </div>

      {/* Password vs Magic Link mode switch */}
      <ConnectedButtonGroup
        aria-label="Sign-in method"
        size="sm"
        value={[mode]}
        onValueChange={(next) => {
          const picked = next[0] as SignInMode | undefined;
          if (!picked) return;
          setMode(picked);
          setFieldErrors({});
          resetFeedback();
        }}
        className="w-full [&>[data-slot=connected-button]]:flex-1"
      >
        <ConnectedButton value="password">Password</ConnectedButton>
        <ConnectedButton value="magic-link">Magic link</ConnectedButton>
      </ConnectedButtonGroup>

      {activeError && (
        <Alert type="error" title="Sign-in failed" onDismiss={() => setSubmitError(null)}>
          {activeError}
        </Alert>
      )}

      {statusMessage && (
        <Alert
          type="success"
          title={statusMessage.title}
          actions={
            <Button
              size="xs"
              variant="text"
              type="button"
              onClick={() => {
                setStatusMessage(null);
                setPassword("");
              }}
            >
              Sign in again
            </Button>
          }
        >
          {statusMessage.body}
        </Alert>
      )}

      {/* OAuth & Passkey */}
      {showOAuth && (
        <>
          <div className="grid grid-cols-2 gap-2.5">
            <Button
              type="button"
              variant="outlined"
              size="sm"
              disabled={pending !== null}
              icon={pending === "google" ? <CircularProgress value={null} size={16} aria-label="Connecting to Google" /> : <GoogleIcon />}
              onClick={() => handleOAuthClick("google")}
              className="w-full"
            >
              Google
            </Button>
            <Button
              type="button"
              variant="outlined"
              size="sm"
              disabled={pending !== null}
              icon={pending === "github" ? <CircularProgress value={null} size={16} aria-label="Connecting to GitHub" /> : <GitHubIcon />}
              onClick={() => handleOAuthClick("github")}
              className="w-full"
            >
              GitHub
            </Button>
          </div>

          <div className="flex items-center gap-3 text-label-medium text-on-surface-variant">
            <Divider className="flex-1" />
            <span>or continue with email</span>
            <Divider className="flex-1" />
          </div>
        </>
      )}

      {/* Email / Password form */}
      <form noValidate onSubmit={handleFormSubmit} className="flex flex-col gap-4">
        <TextField
          ref={emailRef}
          variant="outlined"
          label="Work email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          spellCheck={false}
          placeholder="you@company.com…"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
          }}
          invalid={Boolean(fieldErrors.email)}
          errorText={fieldErrors.email}
          disabled={pending !== null}
          required
        />

        {mode === "password" && (
          <TextField
            ref={passwordRef}
            variant="outlined"
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
            }}
            invalid={Boolean(fieldErrors.password)}
            errorText={fieldErrors.password}
            disabled={pending !== null}
            required
          />
        )}

        {mode === "password" && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="-ms-2.5 flex cursor-pointer items-center gap-1.5 text-body-medium text-on-surface">
              <Checkbox checked={remember} onCheckedChange={setRemember} disabled={pending !== null} />
              <span>Keep me signed in</span>
            </label>
            <a
              href={forgotPasswordHref}
              onClick={(event) => {
                if (onForgotPassword) {
                  onForgotPassword(event);
                } else if (forgotPasswordHref.startsWith("#")) {
                  event.preventDefault();
                  setMode("magic-link");
                }
              }}
              className="focus-ring rounded-shape-extra-small text-label-large text-primary underline-offset-4 hover:underline"
            >
              Forgot password?
            </a>
          </div>
        )}

        <Button
          type="submit"
          variant="filled"
          size="md"
          disabled={pending !== null}
          icon={pending === "form" ? <CircularProgress value={null} size={18} aria-label="Submitting" /> : undefined}
          className="mt-1 w-full"
        >
          {pending === "form"
            ? mode === "magic-link"
              ? "Sending link…"
              : "Signing in…"
            : mode === "magic-link"
              ? "Send magic link"
              : "Sign in"}
        </Button>

        {showPasskey && (
          <Button
            type="button"
            variant="tonal"
            size="sm"
            disabled={pending !== null}
            icon={pending === "passkey" ? <CircularProgress value={null} size={16} aria-label="Verifying passkey" /> : <PasskeyIcon />}
            onClick={handlePasskeyClick}
            className="w-full"
          >
            Sign in with a passkey
          </Button>
        )}
      </form>

      <p className="text-center text-body-medium text-on-surface-variant">
        New to {brandName}?{" "}
        <a
          href={signUpHref}
          onClick={(event) => {
            if (onSignUp) {
              onSignUp(event);
            } else if (signUpHref.startsWith("#")) {
              event.preventDefault();
            }
          }}
          className="focus-ring rounded-shape-extra-small text-label-large text-primary underline-offset-4 hover:underline"
        >
          Create an account
        </a>
      </p>
    </div>
  );

  return (
    <section
      data-slot="sign-in-block"
      aria-label="Sign in"
      className={cn("@container flex w-full flex-col bg-surface text-on-surface", className)}
    >
      {showAside ? (
        <div className="grid min-h-[42rem] flex-1 @4xl:grid-cols-12">
          <div className="flex items-center justify-center @4xl:col-span-7">{formColumn}</div>
          <div className="hidden p-4 @4xl:col-span-5 @4xl:block">{aside ?? <DefaultAside brandName={brandName} />}</div>
        </div>
      ) : (
        <div className="flex min-h-[38rem] flex-1 items-center justify-center p-4">
          <div className="w-full max-w-md rounded-shape-extra-large border border-outline-variant/70 bg-surface-container-lowest shadow-elevation-1 dark:bg-surface-container-low">
            {formColumn}
          </div>
        </div>
      )}
    </section>
  );
}
