// Minimal building blocks. Plain on purpose; restyle these two and the whole app follows.

export function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded border border-gray-300 bg-white p-4">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded border border-gray-300 bg-white p-3">
      <div className="text-xs uppercase tracking-wide text-gray-600">{label}</div>
      <div className="text-2xl font-semibold">{value}</div>
      {sub && <div className="text-xs text-gray-600">{sub}</div>}
    </div>
  );
}
