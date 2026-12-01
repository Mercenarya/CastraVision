import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/useLanguage'

export default function EmployeePage({ eyebrow, title, description, count, children, onBack }) {
  const { t } = useLanguage()
  return <section className="min-w-0 space-y-5 rounded-xl border border-border bg-card p-5 text-card-foreground sm:p-8">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 flex-1"><p className="text-[11px]! font-bold! tracking-wider text-info">{eyebrow}</p><h1 className="mt-1 text-[22px]! font-extrabold! leading-tight!">{title}</h1>{description && <p className="mt-2 text-sm text-muted-foreground">{description}</p>}</div>
      {count != null && <span className="rounded-full border border-info/20 bg-info/15 px-3 py-1 text-xs font-bold text-info">{count}</span>}
    </header>
    {children}
    {onBack && <Button variant="outline" onClick={onBack}><ArrowLeft className="size-4" />{t('navigation.overview')}</Button>}
  </section>
}
