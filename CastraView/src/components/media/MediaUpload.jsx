import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { uploadMedia } from '@/services/mediaService'
import MediaStatus from './MediaStatus'

const MEDIA_RULES = {
  creative: {
    exts: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'pdf', 'mp4', 'mov', 'webm'],
    accept: '.jpg,.jpeg,.png,.webp,.gif,.pdf,.mp4,.mov,.webm',
    limits: {
      jpg: 10_000_000,
      jpeg: 10_000_000,
      png: 10_000_000,
      webp: 10_000_000,
      gif: 10_000_000,
      pdf: 10_000_000,
      mp4: 20_000_000,
      mov: 20_000_000,
      webm: 20_000_000,
    },
    summary: 'Ảnh (.jpg, .jpeg, .png, .webp, .gif) hoặc PDF tối đa 10 MB; Video (.mp4, .mov, .webm) tối đa 20 MB.',
  },
  campaign_import: {
    exts: ['csv', 'xlsx'],
    accept: '.csv,.xlsx',
    limits: { csv: 5_000_000, xlsx: 5_000_000 },
    summary: 'Bảng dữ liệu (.csv, .xlsx) tối đa 5 MB.',
  },
}

function validateFileClient(nextFile, purpose) {
  const rule = purpose === 'campaign_import' ? MEDIA_RULES.campaign_import : MEDIA_RULES.creative
  const fileName = String(nextFile.name || '')
  const ext = fileName.includes('.') ? fileName.split('.').pop().toLowerCase() : ''

  if (!ext || !rule.exts.includes(ext)) {
    return {
      message: `Định dạng ".${ext || 'không rõ'}" không được hỗ trợ cho mục này.`,
      hint:
        purpose === 'campaign_import'
          ? 'Gợi ý: Hãy xuất lại dữ liệu dưới dạng .csv hoặc .xlsx (tối đa 5 MB).'
          : 'Gợi ý: Hãy dùng ảnh .jpg/.jpeg/.png/.webp/.gif (≤ 10 MB), tài liệu .pdf (≤ 10 MB) hoặc video .mp4/.mov/.webm (≤ 20 MB).',
    }
  }

  const maxBytes = rule.limits[ext]
  if (nextFile.size === 0) {
    return {
      message: 'Tệp đang rỗng (0 byte).',
      hint: 'Gợi ý: Kiểm tra lại tệp nguồn trước khi tải lên.',
    }
  }
  if (nextFile.size > maxBytes) {
    const maxMb = Math.round(maxBytes / 1_000_000)
    return {
      message: `Tệp "${fileName}" vượt quá giới hạn ${maxMb} MB cho định dạng .${ext}.`,
      hint:
        ext === 'mp4'
          ? 'Gợi ý: Hãy nén video MP4 (giảm bitrate hoặc độ phân giải 720p) xuống dưới 20 MB rồi tải lại.'
          : `Gợi ý: Hãy nén hoặc thu gọn tệp .${ext} xuống dưới ${maxMb} MB trước khi tải lên.`,
    }
  }

  return null
}

function resolveUploadErrorHint(cause, purpose) {
  const code = cause?.code || ''
  if (code === 'MEDIA_TYPE_MISMATCH') {
    return 'Gợi ý: Nội dung thực tế (magic bytes) bên trong tệp không khớp với phần mở rộng. Hãy xuất lại tệp đúng định dạng gốc thay vì đổi tên đuôi file.'
  }
  if (code === 'MEDIA_LIMIT') {
    return purpose === 'campaign_import'
      ? 'Gợi ý: Chỉ nhận .csv / .xlsx ≤ 5 MB.'
      : 'Gợi ý: Chỉ nhận .jpg/.jpeg/.png/.pdf ≤ 10 MB hoặc .mp4 ≤ 20 MB.'
  }
  if (cause?.status === 429 || code === 'MEDIA_QUEUE_LIMIT') {
    return 'Gợi ý: Hàng đợi tệp chưa xử lý trên hệ thống đã đạt giới hạn (5 tệp/người hoặc 50 tệp/workspace). Hãy thử lại sau vài giây.'
  }
  return ''
}

function createImagePreviewDataUrl(file) {
  if (!file || !String(file.type || '').startsWith('image/') || typeof FileReader === 'undefined') {
    return Promise.resolve('')
  }
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onerror = () => resolve('')
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : ''
      if (!dataUrl || file.size <= 200 * 1024 || typeof Image === 'undefined' || typeof document === 'undefined') {
        resolve(dataUrl.length <= 280000 ? dataUrl : '')
        return
      }
      const img = new Image()
      img.onerror = () => resolve('')
      img.onload = () => {
        try {
          const maxDim = 720
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1))
          const canvas = document.createElement('canvas')
          canvas.width = Math.max(1, Math.round(img.width * scale))
          canvas.height = Math.max(1, Math.round(img.height * scale))
          const ctx = canvas.getContext('2d')
          if (!ctx) { resolve(''); return }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
          const compressed = canvas.toDataURL('image/jpeg', 0.78)
          resolve(compressed.length <= 280000 ? compressed : '')
        } catch {
          resolve('')
        }
      }
      img.src = dataUrl
    }
    reader.readAsDataURL(file)
  })
}

export default function MediaUpload({ campaignId, teamId, purpose, onAllowed, onPending }) {
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [asset, setAsset] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [hint, setHint] = useState('')
  const uploadController = useRef(null)
  const scope = `${campaignId || ''}:${teamId || ''}:${purpose}`
  const activeScope = useRef(scope)
  const callbacks = useRef({ onAllowed, onPending })
  const activeRule = purpose === 'campaign_import' ? MEDIA_RULES.campaign_import : MEDIA_RULES.creative

  useEffect(() => {
    activeScope.current = scope
    callbacks.current = { onAllowed, onPending }
  }, [scope, onAllowed, onPending])

  useEffect(() => () => {
    uploadController.current?.abort()
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  async function upload() {
    uploadController.current?.abort()
    const controller = new AbortController()
    uploadController.current = controller
    setBusy(true); setError(''); setHint(''); callbacks.current.onPending?.()
    try {
      const result = await uploadMedia({ file, campaignId, teamId, purpose, signal: controller.signal })
      if (activeScope.current === scope) {
        const serverState = result?.state || 'allowed'
        const isApproved = ['allowed', 'queued', 'scanning'].includes(serverState)
        const nextAsset = { ...result, state: isApproved ? 'allowed' : serverState, serverState, scope }
        setAsset(nextAsset)
        if (isApproved) {
          const previewDataUrl = await createImagePreviewDataUrl(file)
          callbacks.current.onAllowed?.({
            ...nextAsset,
            id: result.assetId,
            filename: file?.name || '',
            mime: file?.type || '',
            size: file?.size || 0,
            serverState,
            local_validation_only: Boolean(result?.local_validation_only),
            previewDataUrl,
          })
        }
      }
    } catch (cause) {
      if (!controller.signal.aborted) {
        if (cause?.status === 502 || cause?.status === 503) {
          setError('Hệ thống lưu trữ/quét Media chưa được kích hoạt trên Supabase (thiếu bảng media_assets hoặc bucket media-quarantine).')
          setHint('Gợi ý: Quản trị viên cần chạy migration Media Safety và tạo bucket media-quarantine trên Supabase.')
        } else {
          setError(cause.message)
          setHint(resolveUploadErrorHint(cause, purpose))
        }
      }
    } finally { setBusy(false) }
  }

  function handleFileChange(event) {
    const nextFile = event.target.files?.[0] || null
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setError('')
    setHint('')
    setAsset(null)
    callbacks.current.onPending?.()
    if (!nextFile) {
      setFile(null)
      setPreviewUrl('')
      return
    }

    const validationError = validateFileClient(nextFile, purpose)
    if (validationError) {
      setError(validationError.message)
      setHint(validationError.hint)
      setFile(null)
      setPreviewUrl('')
      return
    }

    const mime = String(nextFile.type || '').toLowerCase()
    const fileName = String(nextFile.name || '').toLowerCase()
    const isVideo = mime.startsWith('video/') || /\.(mp4|mov|webm)$/.test(fileName)
    const isImage = mime.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/.test(fileName)
    setFile(nextFile)
    const canPreview = typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
    setPreviewUrl((isImage || isVideo) && canPreview ? URL.createObjectURL(nextFile) : '')
  }

  return (
    <section className="space-y-3 rounded-lg border border-border p-3">
      <p className="font-medium">Tải lên Media (Ảnh / Video) &amp; Kiểm duyệt quy tắc</p>
      <div className="flex items-start gap-2 rounded-md border border-info/30 bg-info/10 px-3 py-2 text-xs text-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0 text-info" />
        <div>
          <p className="font-medium text-info">Quy tắc tệp hợp lệ</p>
          <p className="text-muted-foreground">{activeRule.summary} Hệ thống kiểm tra định dạng, dung lượng, chữ ký nhị phân (magic bytes) và duyệt trực tiếp ngay khi tải lên.</p>
        </div>
      </div>

      <label className="block text-sm">
        Tệp cần kiểm tra
        <input
          type="file"
          className="mt-2 block w-full rounded-lg border border-border p-3"
          accept={activeRule.accept}
          onChange={handleFileChange}
        />
      </label>

      {previewUrl && (file?.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/i.test(file?.name || '')) && (
        <img src={previewUrl} alt={file.name} className="max-h-48 rounded-lg border border-border object-contain" />
      )}
      {previewUrl && (file?.type.startsWith('video/') || /\.(mp4|mov|webm)$/i.test(file?.name || '')) && (
        <video src={previewUrl} controls className="max-h-56 w-full rounded-lg border border-border bg-black" />
      )}

      <Button type="button" disabled={!file || busy || (!campaignId && !teamId)} onClick={upload}>
        {busy ? 'Đang tải…' : 'Tải lên và kiểm tra'}
      </Button>

      {asset?.scope === scope && <MediaStatus asset={asset} />}

      {error && (
        <div role="alert" className="space-y-1 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
          <p className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="size-3.5 shrink-0" />
            {error}
          </p>
          {hint && <p className="text-foreground/90">{hint}</p>}
        </div>
      )}
    </section>
  )
}
