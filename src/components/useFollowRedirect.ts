"use client";

import { useEffect } from "react";
import type { FormState } from "@/app/actions/auth";

export function useFollowRedirect(state: FormState) {
  useEffect(() => {
    const to = state?.redirectTo;
    if (to && to.startsWith("/") && !to.startsWith("//")) window.location.assign(to);
  }, [state]);
}
