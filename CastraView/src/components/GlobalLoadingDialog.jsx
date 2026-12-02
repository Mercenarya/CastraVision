import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useLanguage } from '@/hooks/useLanguage'
import { subscribeLoading } from '@/lib/loadingBus'
import { RadialSpinner } from './RadialSpinner'

/**
 * Dialog loading dùng chung cho toàn bộ chức năng trong hệ thống,
 * đồng bộ theo theme tối + accent info/violet của CastraVision.
 */
export function GlobalLoadingDialog() {
  const { isVietnamese } = useLanguage()
  const isVi = isVietnamese !== false
  const [state, setState] = useState({ active: false, count: 0, label: '' })

  useEffect(() => subscribeLoading(setState), [])

  const titleText =
    state.label || (isVi ? 'Đang xử lý yêu cầu...' : 'Processing request...')
  const subtitleText = isVi
    ? 'Hệ thống đang đồng bộ dữ liệu, vui lòng chờ trong giây lát.'
    : 'Syncing with CastraVision services, please wait a moment.'

  return (
    <Dialog open={state.active}>
      <DialogContent
        showCloseButton={false}
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
        className="max-w-xs sm:max-w-sm border-border bg-card/95 backdrop-blur-md p-6 text-center shadow-2xl"
      >
        <div className="mx-auto flex flex-col items-center gap-4">
          <div className="flex size-24 items-center justify-center rounded-2xl border border-info/25 bg-background/80 shadow-inner">
            <RadialSpinner size="lg" />
          </div>
          <DialogHeader className="items-center text-center gap-1.5">
            <DialogTitle className="text-base font-bold text-foreground">
              {titleText}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              {subtitleText}
            </DialogDescription>
          </DialogHeader>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default GlobalLoadingDialog

