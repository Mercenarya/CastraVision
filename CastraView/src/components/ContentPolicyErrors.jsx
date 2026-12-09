import { useLanguage } from '@/hooks/useLanguage'
import { policyRulesFor } from '@/utils/contentPolicy'

export default function ContentPolicyErrors({ error, field, id }) {
  const { tx } = useLanguage()
  const rules = policyRulesFor(error, field)
  if (!rules.length) return null
  return <p id={id} className="mt-1 text-sm text-destructive" aria-live="polite">
    {tx('Nội dung bị chặn. Hãy sửa cụm từ vi phạm trước khi lưu hoặc gửi duyệt.', 'Content blocked. Correct the prohibited phrase before saving or submitting.')}
    <span className="ml-1 font-mono text-xs">{rules.join(', ')}</span>
  </p>
}
