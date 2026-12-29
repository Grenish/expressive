import { type BlockDoc, className } from "./types";

export const signIn: BlockDoc = {
  overview:
    "Sign in lets someone return to a workspace with a password, an email link, a passkey, Google or GitHub. Use it at the door to an existing account. To collect a name and set up a workspace, use [Sign up](/blocks/sign-up).",
  features: [
    "Switch between a password and a one-time link without typing the email again.",
    "Choose whether to stay signed in on this device.",
    "Follow Forgot password to request a link or open your recovery page.",
    "Start Google, GitHub or passkey sign-in.",
    "Correct an email or password in place and try again.",
  ],
  usage: `"use client";

import { SignInBlock } from "@/components/expressive/blocks/sign-in";
import { auth } from "@/lib/auth";

export function Login() {
  return (
    <SignInBlock
      aside={null}
      signUpHref="/sign-up"
      showPasskey={false}
      onSubmit={async (values) => {
        await auth.signIn(values);
        window.location.assign("/workspace");
      }}
      onMagicLink={(email) => auth.sendLink(email)}
      onOAuth={(provider) => auth.startOAuth(provider)}
    />
  );
}`,
  guides: [
    {
      title: "Show a rejected sign-in",
      intro: [
        "The form shows success when your handler resolves. If your server returns an error status, throw an `Error` with a message the person can read. The form shows it above the fields.",
      ],
      code: `<SignInBlock
  onSubmit={async (values) => {
    const response = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values),
    });
    if (!response.ok) throw new Error("Check your email and password and try again.");
    window.location.assign("/workspace");
  }}
  onMagicLink={(email) => auth.sendLink(email)}
  showOAuth={false}
  showPasskey={false}
/>`,
      tips: ["For an error from a redirect, pass `error`. Dismiss does not clear it, so clear it in the parent when the person tries again."],
    },
    {
      title: "Connect a passkey",
      intro: ["The passkey button calls your handler without submitting the email field. Let your auth client request a challenge and verify the response with your server."],
      code: `<SignInBlock
  onPasskey={async () => {
    await auth.signInWithPasskey();
    window.location.assign("/workspace");
  }}
/>`,
    },
  ],
  props: {
    SignInBlock: [
      { name: "brandName", type: "string", default: "Expressive", description: "Name beside the mark and in the sample panel." },
      { name: "brandMark", type: "ReactNode", description: "Replaces the flower." },
      { name: "title", type: "string", default: "Sign in to your workspace", description: "Heading above the methods." },
      { name: "subtitle", type: "string", default: "Use your work email and password, or request a one-time link.", description: "Text below the heading." },
      { name: "defaultMode", type: "\"password\" | \"magic-link\"", default: "password", description: "Which form opens first." },
      { name: "showOAuth", type: "boolean", default: "true", description: "Show Google and GitHub." },
      { name: "showPasskey", type: "boolean", default: "true", description: "Show the passkey button in both modes." },
      { name: "onSubmit", type: "(values: SignInValues) => void | Promise<void>", description: "Check the password and start a session." },
      { name: "onMagicLink", type: "(email: string) => void | Promise<void>", description: "Send a one-time link to the trimmed address." },
      { name: "onOAuth", type: "(provider: OAuthProvider) => void | Promise<void>", description: "Start sign-in with `\"google\"` or `\"github\"`." },
      { name: "onPasskey", type: "() => void | Promise<void>", description: "Start passkey sign-in." },
      { name: "forgotPasswordHref", type: "string", default: "#forgot-password", description: "Recovery page. A hash link switches to Magic link by default." },
      { name: "onForgotPassword", type: "(event: React.MouseEvent<HTMLAnchorElement>) => void", description: "Handle recovery yourself. Call `preventDefault()` to stay here." },
      { name: "signUpHref", type: "string", default: "#sign-up", description: "Where Create an account goes." },
      { name: "onSignUp", type: "(event: React.MouseEvent<HTMLAnchorElement>) => void", description: "Handle the account link yourself. Call `preventDefault()` to stay here." },
      { name: "error", type: "string | null", description: "Shown above the form instead of a handler error." },
      { name: "aside", type: "ReactNode | null", description: "Replace the right panel. Pass `null` for a centered card." },
      className,
    ],
    SignInValues: [
      { name: "email", type: "string", description: "Address with surrounding spaces removed." },
      { name: "password", type: "string", description: "Exactly what was typed." },
      { name: "remember", type: "boolean", description: "Keep me signed in starts checked." },
    ],
  },
  accessibility: [
    "The sign-in section and the method switch each have a name.",
    "Submitting moves focus to the first invalid field and shows a message below it.",
    "Email and password have labels and autocomplete hints. The submit button says when it is working.",
  ],
  notes: [
    "Missing handlers simulate success. Connect both form modes and each extra method you show. Your app starts the session and handles navigation.",
    "The link confirmation says 15 minutes. Match it to your provider. Replace the sample panel's security and uptime claims before shipping.",
  ],
};
