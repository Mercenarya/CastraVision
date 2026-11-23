export default function ManagerPageHeader({ eyebrow, title, description, actions }) {
  return <header className="flex min-w-0 flex-wrap items-start justify-between gap-5">
    <div className="min-w-0 max-w-3xl"><p className="mb-3 inline-flex rounded border border-info/20 bg-info/10 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-info">{eyebrow}</p><h1 className="text-2xl font-semibold tracking-tight lg:text-3xl">{title}</h1><p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p></div>
    {actions && <div className="flex flex-wrap items-center gap-2 pt-1">{actions}</div>}
  </header>
}
