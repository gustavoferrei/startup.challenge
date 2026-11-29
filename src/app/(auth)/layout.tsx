import Image from "next/image";
import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <Link href="/" title="Conheça o FisioRepasse">
            <Image
              src="/logo-fisiorepasse.png"
              alt="FisioRepasse"
              width={720}
              height={374}
              priority
              unoptimized
              className="mx-auto h-auto w-56"
            />
          </Link>
          <p className="mt-3 text-sm text-slate-500">Repasse das fisioterapeutas a partir da agenda</p>
        </div>
        {children}
        <p className="mt-6 text-center text-xs text-slate-400">
          <a className="hover:underline" href="/privacidade">Política de Privacidade</a> ·{" "}
          <a className="hover:underline" href="/termos">Termos de Uso</a>
        </p>
      </div>
    </main>
  );
}
