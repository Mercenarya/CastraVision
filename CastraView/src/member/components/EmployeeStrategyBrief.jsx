import { useLanguage } from '@/hooks/useLanguage'

function lines(value) {
  return (Array.isArray(value) ? value : [value]).filter(item => typeof item === 'string' && item.trim())
}

export default function EmployeeStrategyBrief({ proposal }) {
  const { t, language } = useLanguage()
  const strategy = proposal.payload?.strategy || {}
  const brief = strategy.brief || {}
  const sections = [
    ['audience', strategy.segment], ['objective', brief.objective],
    ['needs', brief.customerNeeds], ['requirements', brief.requirements],
    ['solution', brief.solution], ['deliverables', brief.deliverables],
    ['message', strategy.message], ['rationale', strategy.rationale],
    ['tone', brief.toneOfVoice], ['cta', brief.cta],
    ['kpis', brief.kpis], ['constraints', brief.constraints],
  ]
  return <section aria-label={t('employeeStrategy.title')} className="min-w-0 space-y-5">
    <header className="space-y-2">
      <h2 className="break-words text-xl font-bold">{proposal.title}</h2>
      <p className="break-words text-sm text-muted-foreground">{t('employeeFlow.campaign')}: {proposal.campaign?.name || t('employeeStrategy.missing')} · v{proposal.version || 1}</p>
      {brief.sourceType === 'demo' && <p className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-warning">{t('employeeStrategy.demoNotice')}</p>}
    </header>
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">{sections.map(([key, value]) => {
      const items = lines(value)
      return <article key={key} className="min-w-0 space-y-3 rounded-lg border border-border bg-background p-5">
        <h3 className="font-semibold">{t('employeeStrategy.' + key)}</h3>
        {items.length ? <ul className="space-y-2 text-sm leading-relaxed">{items.map((item, index) => <li key={index} className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">{item}</li>)}</ul> : <p className="text-sm text-muted-foreground">{t('employeeStrategy.missing')}</p>}
      </article>
    })}</div>
    <article className="min-w-0 space-y-3 rounded-lg border border-border bg-background p-5">
      <h3 className="font-semibold">{t('employeeStrategy.channels')}</h3>
      {strategy.budget_allocation?.length ? <ul className="flex flex-wrap gap-3 text-sm">{strategy.budget_allocation.map((item, index) => <li key={index} className="rounded-lg bg-info/10 px-3 py-2 text-info">{item.channel}: {typeof item.percentage === 'number' ? new Intl.NumberFormat(language === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 }).format(item.percentage) + '%' : t('employeeStrategy.missing')}</li>)}</ul> : <p className="text-sm text-muted-foreground">{t('employeeStrategy.missing')}</p>}
      <p className="text-xs text-muted-foreground">{t('employeeStrategy.allocationNotice')}</p>
    </article>
    <footer className="min-w-0 space-y-2 border-t border-border pt-4 text-sm text-muted-foreground">
      <h3 className="font-semibold text-foreground">{t('employeeStrategy.sources')}</h3>
      {lines(brief.sources).map((source, index) => <p key={index} className="break-words">{source}</p>)}
      <p>{t('employeeFlow.source')}: {brief.sourceType === 'demo' ? t('employeeStrategy.demoSource') : proposal.payload?.provider || t('employeeStrategy.missing')}</p>
      {proposal.payload?.warning && <p className="whitespace-pre-wrap break-words text-warning">{proposal.payload.warning}</p>}
    </footer>
  </section>
}
