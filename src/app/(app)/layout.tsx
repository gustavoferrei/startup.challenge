import Image from "next/image";
import { Nav } from "@/components/Nav";
import { logout } from "@/app/actions/auth";
import { ActionButton } from "@/components/ActionButton";
import { requireUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Image src="/logo-simbolo.png" alt="" width={96} height={96} unoptimized className="h-9 w-9" />
            <div>
              <div className="font-bold text-teal-800">FisioRepasse</div>
              <div className="text-xs text-slate-500">{user.clinic.name}</div>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm text-slate-600">
            <span className="hidden sm:inline">{user.name}</span>
            <ActionButton action={logout} className="btn-link">Sair</ActionButton>
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-4 pb-2">
          <Nav />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
