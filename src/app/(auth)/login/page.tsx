"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFollowRedirect } from "@/components/useFollowRedirect";
import { login } from "@/app/actions/auth";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, undefined);
  useFollowRedirect(state);
  return (
    <form action={action} className="card space-y-4 p-6">
      <h1 className="text-lg font-semibold">Entrar</h1>
      <div>
        <label className="label" htmlFor="email">E-mail</label>
        <input className="input" id="email" name="email" type="email" required autoComplete="email" />
      </div>
      <div>
        <label className="label" htmlFor="password">Senha</label>
        <input className="input" id="password" name="password" type="password" required autoComplete="current-password" />
      </div>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>{pending ? "Entrando..." : "Entrar"}</button>
      <p className="text-center text-sm text-slate-500">
        Clínica nova? <Link className="btn-link" href="/cadastro">Criar conta</Link>
      </p>
    </form>
  );
}
