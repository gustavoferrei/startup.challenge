"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/actions/auth";
import { useFollowRedirect } from "./useFollowRedirect";

export function ActionButton({ action, children, className, confirmMessage, hint }: {
  action: () => Promise<FormState>;
  children: React.ReactNode;
  className?: string;
  confirmMessage?: string;
  hint?: string;
}) {
  const [state, formAction, pending] = useActionState(async () => action(), undefined);
  useFollowRedirect(state);
  return (
    <form action={formAction}>
      <button
        className={className}
        disabled={pending}
        onClick={(e) => {
          if (confirmMessage && !confirm(confirmMessage)) e.preventDefault();
        }}
      >
        {children}
      </button>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {state?.error && <p className="mt-1 text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
