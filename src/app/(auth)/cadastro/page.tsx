"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFollowRedirect } from "@/components/useFollowRedirect";
import { signup } from "@/app/actions/auth";

export default function SignupPage() {
  const [state, action, pending] = useActionState(signup, undefined);
  useFollowRedirect(state);
  return (
    <form action={action} className="card space-y-4 p-6">
      <h1 className="text-lg font-semibold">Criar conta da clínica</h1>
      <div>
        <label className="label" htmlFor="clinicName">Nome da clínica</label>
        <input className="input" id="clinicName" name="clinicName" required />
      </div>
      <div>
        <label className="label" htmlFor="name">Seu nome</label>
        <input className="input" id="name" name="name" required autoComplete="name" />
      </div>
      <div>
        <label className="label" htmlFor="email">E-mail</label>
        <input className="input" id="email" name="email" type="email" required autoComplete="email" />
      </div>
      <div>
        <label className="label" htmlFor="password">Senha</label>
        <input className="input" id="password" name="password" type="password" minLength={10} maxLength={128} required autoComplete="new-password" />
        <p className="mt-1 text-xs text-slate-500">Mínimo de 10 caracteres, com letras e números.</p>
      </div>
      <label className="flex items-start gap-2 text-sm text-slate-600">
        <input type="checkbox" name="terms" required className="mt-0.5 h-4 w-4 accent-teal-700" />
        <span>
          Li e aceito os <Link className="btn-link" href="/termos" target="_blank">Termos de Uso</Link> e a{" "}
          <Link className="btn-link" href="/privacidade" target="_blank">Política de Privacidade</Link>. A clínica é a
          controladora dos dados dos pacientes e das profissionais que cadastrar.
        </span>
      </label>
      {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button className="btn w-full" disabled={pending}>{pending ? "Criando..." : "Criar conta"}</button>
      <p className="text-center text-sm text-slate-500">
        Já tem conta? <Link className="btn-link" href="/login">Entrar</Link>
      </p>
    </form>
  );
}
