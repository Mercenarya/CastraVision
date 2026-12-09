import { useLanguage } from '@/hooks/useLanguage'
import { cn } from '@/lib/utils'

const tones = {
  approved: 'border-success/25 bg-success/10 text-success',
  completed: 'border-success/25 bg-success/10 text-success',
  active: 'border-success/25 bg-success/10 text-success',
  pending: 'border-warning/25 bg-warning/10 text-warning',
  escalated: 'border-warning/25 bg-warning/10 text-warning',
  revision_requested: 'border-coral/25 bg-coral/10 text-coral',
  rejected: 'border-destructive/25 bg-destructive/10 text-destructive',
  blocked: 'border-coral/25 bg-coral/10 text-coral',
  in_progress: 'border-info/25 bg-info/10 text-info',
  draft: 'border-border bg-muted text-muted-foreground',
}

export default function EmployeeStatusBadge({ status }) {
  const { t } = useLanguage()
  return <span className={cn('inline-flex shrink-0 items-center rounded border px-2 py-1 text-[10px]! font-bold! uppercase',tones[status] || 'border-border bg-muted text-muted-foreground')}>{t(`employeeFlow.status.${status}`)}</span>
}
