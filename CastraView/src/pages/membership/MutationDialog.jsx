import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/useLanguage'

export default function MutationDialog({
  title,
  description,
  onClose,
  onSubmit,
  submitLabel,
  children,
  destructive = false,
}) {
  const { isVietnamese } = useLanguage()
  const isVi = isVietnamese !== false
  const defaultSubmitLabel = isVi ? 'Lưu thay đổi' : 'Save Changes'

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await onSubmit()
      onClose()
    } catch (cause) {
      setError(cause.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !busy) onClose() }}>
      <DialogContent
        showCloseButton={!busy}
        className="max-h-[90dvh] overflow-y-auto border border-[#2b3245] bg-[#171b26] text-[#dfe2f1]"
        onEscapeKeyDown={event => { if (busy) event.preventDefault() }}
      >
        <DialogHeader>
          <DialogTitle className="text-white text-lg font-bold">{title}</DialogTitle>
          <DialogDescription className="text-xs text-[#9aa2be]">{description}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-5 pt-2">
          <fieldset disabled={busy} className="grid gap-4">
            {children}
          </fieldset>
          {error && (
            <p role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-400">
              {error}
            </p>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={busy}
              className="border-[#3e4459] bg-[#1e2330] text-[#dfe2f1] hover:bg-[#282f40]"
            >
              {isVi ? 'Hủy' : 'Cancel'}
            </Button>
            <Button
              type="submit"
              disabled={busy}
              className={
                destructive
                  ? 'bg-rose-600 text-white hover:bg-rose-500'
                  : 'bg-emerald-600 text-white hover:bg-emerald-500'
              }
            >
              {busy ? (isVi ? 'Đang xử lý…' : 'Processing…') : (submitLabel || defaultSubmitLabel)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
