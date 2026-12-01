import { cn } from '@/lib/utils'

export default function LeaderMetricCard({ label, value, detail, icon: Icon, tone = 'text-info', badge, unit, compact = false, footer }) {
  return <article className={cn('min-w-0 rounded-xl border border-border bg-card text-card-foreground', compact ? 'min-h-[178px] p-4 2xl:min-h-[154px]' : 'min-h-[175px] p-5')}>
    <div className="mb-2.5 flex items-start justify-between gap-2"><p className={cn('font-bold uppercase tracking-wider text-muted-foreground', compact ? 'text-[10px]' : 'font-mono text-[11px]')}>{label}</p>{badge ? <span className={cn('shrink-0 rounded border border-current/30 bg-current/5 px-1.5 py-0.5 text-[9px]',tone)}>{badge}</span> : !compact && Icon && <Icon aria-hidden="true" className={cn('size-4 shrink-0', tone)} />}</div>
    <div className="flex flex-wrap items-baseline gap-2"><p className={cn('break-words text-[30px] font-extrabold leading-tight tracking-tight tabular-nums', compact ? 'text-foreground' : tone)}>{value}</p>{unit && <span className="text-xs font-semibold text-muted-foreground">{unit}</span>}</div>
    <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{detail}</p>
    {footer && <div className="mt-4 border-t border-border pt-3 text-[11px]">{footer}</div>}
  </article>
}
