"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/actions/auth";
import { useFollowRedirect } from "./useFollowRedirect";

export function ActionForm({
  action,
  submitLabel,
  className,
  children,
}: {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  submitLabel: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  useFollowRedirect(state);
  return (
    <form action={formAction} className={className}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" disabled={pending}>{pending ? "Salvando..." : submitLabel}</button>
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p className="text-sm text-teal-700">{state.ok}</p>}
      </div>
    </form>
  );
}
