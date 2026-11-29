export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-xl font-semibold">{title}</h1>
      {children && <p className="mt-1 max-w-3xl text-sm text-slate-500">{children}</p>}
    </div>
  );
}
