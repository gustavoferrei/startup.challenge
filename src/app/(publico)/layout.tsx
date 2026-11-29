import Link from "next/link";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/" className="text-xl font-bold text-teal-800">FisioRepasse</Link>
      <article className="legal card mt-6 p-6 sm:p-8">{children}</article>
      <p className="mt-6 text-center text-xs text-slate-400">
        <Link className="hover:underline" href="/privacidade">Política de Privacidade</Link> ·{" "}
        <Link className="hover:underline" href="/termos">Termos de Uso</Link> ·{" "}
        <Link className="hover:underline" href="/login">Entrar</Link>
      </p>
    </main>
  );
}
