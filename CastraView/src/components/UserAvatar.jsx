import { useState } from 'react'
import { cn } from '@/lib/utils'

export default function UserAvatar({ src, name = '', alt = name, className }) {
  const [failedUrl, setFailedUrl] = useState('')
  let safeUrl = ''
  try {
    const url = new URL(src)
    if (url.protocol === 'https:' && !url.username && !url.password) safeUrl = url.href
  } catch { /* Missing or invalid URL uses initials. */ }
  const initials = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '?'
  return <span className={cn('inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/15 text-xs font-bold text-primary', className)}>
    {safeUrl && failedUrl !== safeUrl ? <img src={safeUrl} alt={alt} className="size-full object-cover" referrerPolicy="no-referrer" onError={() => setFailedUrl(safeUrl)} /> : <span aria-label={alt}>{initials}</span>}
  </span>
}
