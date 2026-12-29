import { type BlockDoc, className } from "./types";

export const signUp: BlockDoc = {
  overview:
    "Sign up collects the details for a personal or team account and tells the person where to find their verification link. Use it for new accounts. For someone coming back, use [Sign in](/blocks/sign-in).",
  features: [
    "Choose Personal or Team and pick a workspace address for a team.",
    "See the password checklist and strength meter change while typing.",
    "Read the terms and privacy policy before accepting them.",
    "Start with Google or GitHub instead of filling out the form.",
    "Request another verification email or go back to correct the address.",
  ],
  usage: `"use client";

import { SignUpBlock } from "@/components/expressive/blocks/sign-up";
import { auth } from "@/lib/auth";

export function Register() {
  return (
    <SignUpBlock
      aside={null}
      signInHref="/sign-in"
      termsHref="/terms"
      privacyHref="/privacy"
      onSubmit={(values) => auth.register(values)}
      onResendVerification={(email) => auth.resendVerification(email)}
      onOAuth={(provider) => auth.startOAuth(provider)}
    />
  );
}`,
  guides: [
    {
      title: "Check a workspace name",
      intro: [
        "The team form sends the part before `.app`. Check availability when creating the account on your server. Throw an `Error` to keep the form open with the person's answers.",
      ],
      code: `<SignUpBlock
  onSubmit={async (values) => {
    const result = await api.createAccount(values);
    if (result.workspaceTaken) throw new Error("That workspace name is taken.");
    if (!result.ok) throw new Error("Could not create the account. Try again.");
  }}
  onResendVerification={(email) => api.resendVerification(email)}
/>`,
      tips: ["Send the first verification email as part of account creation. The block switches to Check your inbox as soon as `onSubmit` resolves."],
    },
    {
      title: "Connect Google and GitHub",
      intro: ["These buttons pass only the provider. Start the redirect in your handler. Collect any missing team details or terms acceptance when the person returns."],
      code: `<SignUpBlock
  onOAuth={(provider) => window.location.assign("/auth/" + provider)}
/>`,
    },
  ],
  props: {
    SignUpBlock: [
      { name: "brandName", type: "string", default: "Expressive", description: "Name beside the mark and in the sample panel." },
      { name: "brandMark", type: "ReactNode", description: "Replaces the sunny shape." },
      { name: "title", type: "string", default: "Create your account", description: "Form heading." },
      { name: "subtitle", type: "string", default: "Start free and switch plans any time.", description: "Text under the heading." },
      { name: "showOAuth", type: "boolean", default: "true", description: "Show Google and GitHub." },
      { name: "showAccountType", type: "boolean", default: "true", description: "Show the Personal and Team choices. Starts on Personal." },
      { name: "onSubmit", type: "(values: SignUpValues) => void | Promise<void>", description: "Create the account and send the verification email." },
      { name: "onOAuth", type: "(provider: SignUpOAuthProvider) => void | Promise<void>", description: "Start registration with `\"google\"` or `\"github\"`." },
      { name: "onResendVerification", type: "(email: string) => void | Promise<void>", description: "Send a fresh link from the inbox screen." },
      { name: "signInHref", type: "string", default: "#sign-in", description: "Link for existing accounts." },
      { name: "onSignIn", type: "(event: React.MouseEvent<HTMLAnchorElement>) => void", description: "Handle the sign-in link. Call `preventDefault()` to stay here." },
      { name: "termsHref", type: "string", default: "#terms", description: "Terms link." },
      { name: "privacyHref", type: "string", default: "#privacy", description: "Privacy policy link." },
      { name: "error", type: "string | null", description: "Message above the form, shown instead of a handler error." },
      { name: "aside", type: "ReactNode | null", description: "Replace the left panel. Pass `null` for a centered card." },
      className,
    ],
    SignUpValues: [
      { name: "accountType", type: "\"personal\" | \"team\"", description: "The selected account type." },
      { name: "firstName / lastName", type: "string", description: "Trimmed names. Only the first is required." },
      { name: "email", type: "string", description: "Trimmed work address." },
      { name: "password", type: "string", description: "Passed as typed. The form requires eight characters." },
      { name: "workspace", type: "string", description: "Team only. Lowercase letters, digits and hyphens." },
      { name: "acceptedTerms", type: "boolean", description: "Must be true for the email form to submit." },
    ],
  },
  accessibility: [
    "The account switch has a name. The name, email and password fields have autocomplete hints.",
    "Focus moves to the first invalid text field on submit.",
    "Password strength has a labeled progress bar and a word such as Good or Strong.",
    "The terms checkbox reports an invalid state and its error has `role=\"alert\"`.",
  ],
  notes: [
    "Without handlers the block simulates registration and resending. Replace the sample links and the pricing text in the panel.",
    "The other password checks are suggestions. Enforce your rules on the server and verify the email there.",
    "Use a different email returns to the same form with its values still in memory.",
    "If `onResendVerification` rejects, no error message is shown.",
  ],
};
