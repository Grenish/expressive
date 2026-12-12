"use client";

import * as React from "react";
import { Alert } from "@/registry/components/alert";
import { Button } from "@/registry/components/button";
import { ConnectedButton, ConnectedButtonGroup } from "@/registry/components/button-group";
import { Checkbox } from "@/registry/components/checkbox";
import { Divider } from "@/registry/components/divider";
import { CircularProgress, LinearProgress } from "@/registry/components/progress";
import { Shape } from "@/registry/components/shape";
import { TextField } from "@/registry/components/text-field";
import { cn } from "@/registry/lib/utils";

/*
 * Sign-up block: a ready-to-use Material 3 Expressive account creation screen
 * with Personal/Team workspace setup, live password strength meter & checklist,
 * OAuth buttons, inline validation, and an email-verification confirmation view.
 */

export type SignUpAccountType = "personal" | "team";
export type SignUpOAuthProvider = "google" | "github";

export interface SignUpValues {
  accountType: SignUpAccountType;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  workspace?: string;
  acceptedTerms: boolean;
}

export interface SignUpBlockProps {
  brandName?: string;
  brandMark?: React.ReactNode;
  title?: string;
  subtitle?: string;
  showOAuth?: boolean;
  showAccountType?: boolean;
  /** Called with validated account details. Throw an Error to show its message inline. */
  onSubmit?: (values: SignUpValues) => void | Promise<void>;
  onOAuth?: (provider: SignUpOAuthProvider) => void | Promise<void>;
  onResendVerification?: (email: string) => void | Promise<void>;
  signInHref?: string;
  onSignIn?: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  termsHref?: string;
  privacyHref?: string;
  error?: string | null;
  /** Replace the left onboarding panel, or pass `null` for a centered card layout. */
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

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-3.5">
      <path d="M9.55 17.65 4.2 12.3l1.43-1.4 3.92 3.92 8.82-8.82 1.43 1.4Z" />
    </svg>
  );
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ONBOARDING_STEPS = [
  { step: "01", title: "Create your account", detail: "Start with email, Google or GitHub." },
  { step: "02", title: "Pick a seed color", detail: "Generate light and dark roles automatically." },
  { step: "03", title: "Invite your team", detail: "Share projects, components and previews." },
];

function evaluatePassword(password: string) {
  const rules = [
    { id: "length", label: "8+ characters", met: password.length >= 8 },
    { id: "mixed", label: "Uppercase & number", met: /[A-Z]/.test(password) && /\d/.test(password) },
    { id: "symbol", label: "Symbol or 12+ chars", met: /[^A-Za-z0-9]/.test(password) || password.length >= 12 },
  ];
  const score = rules.filter((r) => r.met).length;
  const percent = password.length === 0 ? 0 : Math.max(18, Math.round((score / rules.length) * 100));
  const label = password.length === 0 ? "" : score <= 1 ? "Weak" : score === 2 ? "Good" : "Strong";
  return { rules, score, percent, label };
}

function DefaultAside({ brandName }: { brandName: string }) {
  return (
    <div className="relative isolate flex h-full min-h-[30rem] flex-col justify-between overflow-hidden rounded-shape-extra-large bg-tertiary-container p-8 text-on-tertiary-container lg:p-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <Shape name="sunny" className="absolute -top-16 -right-20 size-72 text-tertiary/16" />
        <Shape name="cookie-12" className="absolute right-6 bottom-20 size-32 text-primary/14" />
        <Shape name="flower" className="absolute -bottom-16 -left-14 size-56 text-on-tertiary-container/8" />
      </div>

      <div className="flex items-center gap-2.5">
        <span className="inline-flex items-center gap-2 rounded-shape-full bg-surface/85 px-3 py-1 text-label-medium text-on-surface backdrop-blur-xs">
          <Shape name="soft-burst" className="size-3.5 text-tertiary" />
          Get started in 2 minutes
        </span>
      </div>

      <div className="my-8 flex flex-col gap-5">
        <h3 className="font-display text-headline-large leading-[1.05] font-bold tracking-tight text-balance">
          Build your workspace on {brandName}.
        </h3>
        <p className="max-w-sm text-body-large text-pretty opacity-85">
          Set up your first project in seconds, customize tokens live, and invite teammates whenever you&apos;re ready.
        </p>

        <ol className="mt-2 flex flex-col gap-3.5">
          {ONBOARDING_STEPS.map((item) => (
            <li key={item.step} className="flex items-start gap-3.5">
              <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-shape-full bg-surface/75 font-mono text-label-small font-semibold text-on-surface">
                {item.step}
              </span>
              <div className="flex flex-col">
                <span className="text-title-small font-semibold">{item.title}</span>
                <span className="text-body-small opacity-80">{item.detail}</span>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-on-tertiary-container/15 pt-5 text-body-small opacity-80">
        <span>No credit card required</span>
        <span>Free forever for solo projects</span>
      </div>
    </div>
  );
}

interface FieldErrors {
  firstName?: string;
  email?: string;
  password?: string;
  workspace?: string;
  terms?: string;
}

export function SignUpBlock({
  brandName = "Expressive",
  brandMark,
  title = "Create your account",
  subtitle = "Start free and switch plans any time.",
  showOAuth = true,
  showAccountType = true,
  onSubmit,
  onOAuth,
  onResendVerification,
  signInHref = "#sign-in",
  onSignIn,
  termsHref = "#terms",
  privacyHref = "#privacy",
  error: externalError,
  aside,
  className,
}: SignUpBlockProps) {
  const [accountType, setAccountType] = React.useState<SignUpAccountType>("personal");
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [workspace, setWorkspace] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [acceptedTerms, setAcceptedTerms] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState<null | "form" | SignUpOAuthProvider | "resend">(null);
  const [createdEmail, setCreatedEmail] = React.useState<string | null>(null);
  const [resentNote, setResentNote] = React.useState(false);

  const firstNameRef = React.useRef<HTMLInputElement>(null);
  const emailRef = React.useRef<HTMLInputElement>(null);
  const workspaceRef = React.useRef<HTMLInputElement>(null);
  const passwordRef = React.useRef<HTMLInputElement>(null);

  const strength = React.useMemo(() => evaluatePassword(password), [password]);
  const activeError = externalError ?? submitError;
  const showAside = aside !== null;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    const trimmedFirst = firstName.trim();
    const trimmedEmail = email.trim();
    const trimmedWorkspace = workspace.trim();
    const nextErrors: FieldErrors = {};

    if (!trimmedFirst) nextErrors.firstName = "Enter your first name.";
    if (!trimmedEmail) {
      nextErrors.email = "Enter your email address.";
    } else if (!EMAIL_RE.test(trimmedEmail)) {
      nextErrors.email = "Use a valid email format, like name@company.com.";
    }
    if (accountType === "team" && !trimmedWorkspace) {
      nextErrors.workspace = "Pick a workspace slug for your team.";
    }
    if (password.length < 8) {
      nextErrors.password = "Use at least 8 characters for your password.";
    }
    if (!acceptedTerms) {
      nextErrors.terms = "Accept the terms to create your account.";
    }

    setFieldErrors(nextErrors);
    if (nextErrors.firstName) return firstNameRef.current?.focus();
    if (nextErrors.email) return emailRef.current?.focus();
    if (nextErrors.workspace) return workspaceRef.current?.focus();
    if (nextErrors.password) return passwordRef.current?.focus();
    if (nextErrors.terms) return;

    setPending("form");
    try {
      const payload: SignUpValues = {
        accountType,
        firstName: trimmedFirst,
        lastName: lastName.trim(),
        email: trimmedEmail,
        password,
        workspace: accountType === "team" ? trimmedWorkspace : undefined,
        acceptedTerms,
      };
      if (onSubmit) {
        await onSubmit(payload);
      } else {
        await new Promise((resolve) => setTimeout(resolve, 700));
      }
      setCreatedEmail(trimmedEmail);
      setResentNote(false);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Could not create your account. Please try again.");
    } finally {
      setPending(null);
    }
  };

  const handleOAuthClick = async (provider: SignUpOAuthProvider) => {
    setSubmitError(null);
    setPending(provider);
    try {
      if (onOAuth) {
        await onOAuth(provider);
      } else {
        await new Promise((resolve) => setTimeout(resolve, 550));
        setCreatedEmail(provider === "google" ? "you@gmail.com" : "you@github.com");
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "OAuth sign-up failed. Please try again.");
    } finally {
      setPending(null);
    }
  };

  const handleResend = async () => {
    if (!createdEmail) return;
    setPending("resend");
    try {
      if (onResendVerification) {
        await onResendVerification(createdEmail);
      } else {
        await new Promise((resolve) => setTimeout(resolve, 450));
      }
      setResentNote(true);
    } finally {
      setPending(null);
    }
  };

  const formColumn = createdEmail ? (
    <div className="mx-auto flex w-full max-w-md flex-col justify-center gap-6 px-5 py-10 sm:px-8">
      <span className="grid size-14 place-items-center rounded-shape-large bg-tertiary-container text-on-tertiary-container">
        <Shape name="soft-burst" className="size-8" />
      </span>
      <div className="flex flex-col gap-2">
        <h2 className="font-display text-headline-medium font-bold tracking-tight text-on-surface">Check your inbox</h2>
        <p className="text-body-medium text-pretty text-on-surface-variant">
          We sent a verification link to <strong className="font-medium text-on-surface">{createdEmail}</strong>. Open it to finish
          setting up your workspace.
        </p>
      </div>

      {resentNote && (
        <Alert type="success" title="Verification email resent">
          A fresh link is on its way. Check your spam folder if it takes longer than a minute.
        </Alert>
      )}

      <div className="flex flex-col gap-2.5">
        <Button
          type="button"
          variant="filled"
          size="md"
          disabled={pending === "resend"}
          icon={pending === "resend" ? <CircularProgress value={null} size={18} aria-label="Resending" /> : undefined}
          onClick={handleResend}
          className="w-full"
        >
          {pending === "resend" ? "Sending…" : "Resend verification email"}
        </Button>
        <Button
          type="button"
          variant="text"
          size="sm"
          onClick={() => {
            setCreatedEmail(null);
            setResentNote(false);
          }}
          className="w-full"
        >
          Use a different email
        </Button>
      </div>
    </div>
  ) : (
    <div className="mx-auto flex w-full max-w-md flex-col justify-center gap-5 px-5 py-8 sm:px-8 sm:py-10">
      {/* Brand lockup */}
      <div className="flex items-center gap-2.5">
        {brandMark ?? (
          <span className="grid size-9 place-items-center rounded-shape-medium bg-tertiary-container text-on-tertiary-container">
            <Shape name="sunny" className="size-5" />
          </span>
        )}
        <span className="font-display text-title-large font-semibold tracking-tight text-on-surface">{brandName}</span>
      </div>

      {/* Heading */}
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-headline-medium font-bold tracking-tight text-balance text-on-surface">{title}</h2>
        <p className="text-body-medium text-pretty text-on-surface-variant">{subtitle}</p>
      </div>

      {showAccountType && (
        <ConnectedButtonGroup
          aria-label="Account type"
          size="sm"
          value={[accountType]}
          onValueChange={(next) => {
            const picked = next[0] as SignUpAccountType | undefined;
            if (picked) setAccountType(picked);
          }}
          className="w-full [&>[data-slot=connected-button]]:flex-1"
        >
          <ConnectedButton value="personal">Personal</ConnectedButton>
          <ConnectedButton value="team">Team</ConnectedButton>
        </ConnectedButtonGroup>
      )}

      {activeError && (
        <Alert type="error" title="Could not create account" onDismiss={() => setSubmitError(null)}>
          {activeError}
        </Alert>
      )}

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
            <span>or sign up with email</span>
            <Divider className="flex-1" />
          </div>
        </>
      )}

      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="grid gap-4 @md:grid-cols-2">
          <TextField
            ref={firstNameRef}
            variant="outlined"
            label="First name"
            name="firstName"
            autoComplete="given-name"
            value={firstName}
            onChange={(event) => {
              setFirstName(event.target.value);
              if (fieldErrors.firstName) setFieldErrors((prev) => ({ ...prev, firstName: undefined }));
            }}
            invalid={Boolean(fieldErrors.firstName)}
            errorText={fieldErrors.firstName}
            disabled={pending !== null}
            required
          />
          <TextField
            variant="outlined"
            label="Last name"
            name="lastName"
            autoComplete="family-name"
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            disabled={pending !== null}
          />
        </div>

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

        {accountType === "team" && (
          <TextField
            ref={workspaceRef}
            variant="outlined"
            label="Workspace URL"
            name="workspace"
            spellCheck={false}
            suffix=".app"
            placeholder="acme-design…"
            value={workspace}
            onChange={(event) => {
              setWorkspace(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
              if (fieldErrors.workspace) setFieldErrors((prev) => ({ ...prev, workspace: undefined }));
            }}
            invalid={Boolean(fieldErrors.workspace)}
            errorText={fieldErrors.workspace}
            supportingText="Lowercase letters, numbers and hyphens."
            disabled={pending !== null}
            required
          />
        )}

        <div className="flex flex-col gap-2">
          <TextField
            ref={passwordRef}
            variant="outlined"
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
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

          {/* Live password strength feedback */}
          <div className="flex flex-col gap-2 px-1">
            <div className="flex items-center gap-3">
              <LinearProgress value={strength.percent} aria-label="Password strength" className="flex-1" />
              {strength.label && (
                <span className="text-label-small font-medium text-on-surface-variant">{strength.label}</span>
              )}
            </div>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-body-small text-on-surface-variant">
              {strength.rules.map((rule) => (
                <li key={rule.id} className={cn("flex items-center gap-1.5 transition-colors spring-effects-fast", rule.met && "text-primary")}>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-4 place-items-center rounded-shape-full border transition-colors spring-effects-fast",
                      rule.met ? "border-primary bg-primary text-on-primary" : "border-outline-variant text-transparent",
                    )}
                  >
                    <CheckIcon />
                  </span>
                  <span>{rule.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="-ms-2.5 flex cursor-pointer items-center gap-1.5 text-body-small text-on-surface-variant">
            <Checkbox
              checked={acceptedTerms}
              onCheckedChange={(checked) => {
                setAcceptedTerms(checked);
                if (checked && fieldErrors.terms) setFieldErrors((prev) => ({ ...prev, terms: undefined }));
              }}
              aria-invalid={Boolean(fieldErrors.terms) || undefined}
              disabled={pending !== null}
            />
            <span>
              I agree to the{" "}
              <a
                href={termsHref}
                onClick={(e) => termsHref.startsWith("#") && e.preventDefault()}
                className="focus-ring rounded-shape-extra-small text-on-surface underline underline-offset-4 hover:text-primary"
              >
                Terms
              </a>{" "}
              &amp;{" "}
              <a
                href={privacyHref}
                onClick={(e) => privacyHref.startsWith("#") && e.preventDefault()}
                className="focus-ring rounded-shape-extra-small text-on-surface underline underline-offset-4 hover:text-primary"
              >
                Privacy Policy
              </a>
              .
            </span>
          </label>
          {fieldErrors.terms && (
            <p role="alert" className="px-1 text-body-small text-error">
              {fieldErrors.terms}
            </p>
          )}
        </div>

        <Button
          type="submit"
          variant="filled"
          size="md"
          disabled={pending !== null}
          icon={pending === "form" ? <CircularProgress value={null} size={18} aria-label="Creating account" /> : undefined}
          className="mt-1 w-full"
        >
          {pending === "form" ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="text-center text-body-medium text-on-surface-variant">
        Already have an account?{" "}
        <a
          href={signInHref}
          onClick={(event) => {
            if (onSignIn) {
              onSignIn(event);
            } else if (signInHref.startsWith("#")) {
              event.preventDefault();
            }
          }}
          className="focus-ring rounded-shape-extra-small text-label-large text-primary underline-offset-4 hover:underline"
        >
          Sign in
        </a>
      </p>
    </div>
  );

  return (
    <section
      data-slot="sign-up-block"
      aria-label="Create account"
      className={cn("@container flex w-full flex-col bg-surface text-on-surface", className)}
    >
      {showAside ? (
        <div className="grid min-h-[44rem] flex-1 @4xl:grid-cols-12">
          <div className="hidden p-4 @4xl:col-span-5 @4xl:block">{aside ?? <DefaultAside brandName={brandName} />}</div>
          <div className="flex items-center justify-center @4xl:col-span-7">{formColumn}</div>
        </div>
      ) : (
        <div className="flex min-h-[40rem] flex-1 items-center justify-center p-4">
          <div className="w-full max-w-md rounded-shape-extra-large border border-outline-variant/70 bg-surface-container-lowest shadow-elevation-1 dark:bg-surface-container-low">
            {formColumn}
          </div>
        </div>
      )}
    </section>
  );
}
