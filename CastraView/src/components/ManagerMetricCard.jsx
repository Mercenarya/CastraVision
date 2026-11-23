export default function ManagerMetricCard({ label, value, detail, icon: Icon }) {
  return <article className="min-w-0 rounded-xl border border-border bg-card p-5"><div className="flex items-center justify-between gap-3"><h2 className="font-mono text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</h2>{Icon && <span className="rounded bg-info/10 p-2 text-info"><Icon size={16} /></span>}</div><p className="my-4 break-words text-2xl font-semibold tracking-tight tabular-nums">{value}</p><p className="text-xs leading-5 text-muted-foreground">{detail}</p></article>
}
