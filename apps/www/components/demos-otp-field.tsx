"use client";

import * as React from "react";
import { Button } from "@/registry/components/button";
import { OTPField, type OTPFieldStatus } from "@/registry/components/otp-field";

const right = "246810";

/** Checks the code by itself once it's complete. */
function SignIn() {
  const [code, setCode] = React.useState("");
  const [status, setStatus] = React.useState<OTPFieldStatus>("idle");
  const timer = React.useRef<number>(undefined);
  React.useEffect(() => () => window.clearTimeout(timer.current), []);

  const verify = (value: string) => {
    setStatus("loading");
    timer.current = window.setTimeout(() => setStatus(value === right ? "success" : "error"), 1400);
  };

  return (
    <div className="flex w-full flex-col gap-4 rounded-shape-extra-large bg-surface-container-low p-6 sm:p-8">
      <OTPField
        label="Enter the code we sent you"
        size="lg"
        groupSize={3}
        value={code}
        onValueChange={(value) => {
          setCode(value);
          // Typing again after a mistake is a new try.
          if (status === "error") setStatus("idle");
        }}
        onValueComplete={verify}
        status={status}
        supportingText={status === "loading" ? "Checking…" : status === "success" ? "That’s the one. You’re in." : `Type or paste ${right} to get in. Any other code is wrong.`}
        errorText="That code doesn’t match. Try again."
      />
      <Button
        variant="standard"
        size="sm"
        className="-ms-4 self-start"
        disabled={status === "loading"}
        onClick={() => {
          setCode("");
          setStatus("idle");
        }}
      >
        Start over
      </Button>
    </div>
  );
}

export function OTPFieldDemo() {
  return (
    <div className="grid w-full max-w-xl gap-x-8 gap-y-8 sm:grid-cols-[2fr_3fr]">
      <div className="sm:col-span-2">
        <SignIn />
      </div>
      <OTPField label="PIN" length={4} size="sm" mask autoComplete="off" supportingText="Hidden as you type" />
      <OTPField label="Invite code" length={6} size="sm" variant="outlined" validationType="alphanumeric" normalizeValue={(value) => value.toUpperCase()} autoComplete="off" supportingText="Letters and numbers" />
    </div>
  );
}
