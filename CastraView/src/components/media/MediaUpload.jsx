import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/useLanguage'
import { uploadMedia, getMediaAsset } from '@/services/mediaService'
import MediaStatus from './MediaStatus'

const MEDIA_RULES = {
  creative: {
    exts: ['jpg', 'jpeg', 'png', 'pdf', 'mp4'],
    accept: '.jpg,.jpeg,.png,.pdf,.mp4',
    limits: {
      jpg: 10_000_000,
      jpeg: 10_000_000,
      png: 10_000_000,
      pdf: 10_000_000,
      mp4: 20_000_000,
    },
  },
  campaign_import: {
    exts: ['csv', 'xlsx'],
    accept: '.csv,.xlsx',
    limits: { csv: 5_000_000, xlsx: 5_000_000 },
  },
}

function getRuleSummary(purpose, tx) {
  return purpose === 'campaign_import'
    ? tx('Bảng dữ liệu (.csv, .xlsx) tối đa 5 MB.', 'Spreadsheet files (.csv, .xlsx) up to 5 MB.')
    : tx(
        'Ảnh (.jpg, .jpeg, .png) hoặc PDF tối đa 10 MB; video .mp4 tối đa 20 MB.',
        'Images (.jpg, .jpeg, .png) or PDF up to 10 MB; MP4 videos up to 20 MB.'
      )
}

function validateFileClient(nextFile, purpose, tx) {
  const rule = purpose === 'campaign_import' ? MEDIA_RULES.campaign_import : MEDIA_RULES.creative
  const fileName = String(nextFile.name || '')
  const ext = fileName.includes('.') ? fileName.split('.').pop().toLowerCase() : ''

  if (!ext || !rule.exts.includes(ext)) {
    const extLabel = ext || tx('không rõ', 'unknown')
    return {
      message: tx(
        `Định dạng ".${extLabel}" không được hỗ trợ cho mục này.`,
        `Format ".${extLabel}" is not supported for this purpose.`
      ),
      hint:
        purpose === 'campaign_import'
          ? tx(
              'Gợi ý: Hãy xuất lại dữ liệu dưới dạng .csv hoặc .xlsx (tối đa 5 MB).',
              'Hint: Export your data as .csv or .xlsx (up to 5 MB).'
            )
          : tx(
              'Gợi ý: Hãy dùng ảnh .jpg/.jpeg/.png hoặc PDF (≤ 10 MB), video .mp4 (≤ 20 MB).',
              'Hint: Use .jpg/.jpeg/.png images or PDF (≤ 10 MB), or .mp4 videos (≤ 20 MB).'
            ),
    }
  }

  const maxBytes = rule.limits[ext]
  if (nextFile.size === 0) {
    return {
      message: tx('Tệp đang rỗng (0 byte).', 'File is empty (0 bytes).'),
      hint: tx('Gợi ý: Kiểm tra lại tệp nguồn trước khi tải lên.', 'Hint: Check the source file before uploading.'),
    }
  }
  if (nextFile.size > maxBytes) {
    const maxMb = Math.round(maxBytes / 1_000_000)
    return {
      message: tx(
        `Tệp "${fileName}" vượt quá giới hạn ${maxMb} MB cho định dạng .${ext}.`,
        `File "${fileName}" exceeds the ${maxMb} MB limit for .${ext} format.`
      ),
      hint:
        ext === 'mp4'
          ? tx(
              'Gợi ý: Hãy nén video MP4 (giảm bitrate hoặc độ phân giải 720p) xuống dưới 20 MB rồi tải lại.',
              'Hint: Compress the MP4 video (reduce bitrate or 720p resolution) under 20 MB and upload again.'
            )
          : tx(
              `Gợi ý: Hãy nén hoặc thu gọn tệp .${ext} xuống dưới ${maxMb} MB trước khi tải lên.`,
              `Hint: Compress or shrink the .${ext} file under ${maxMb} MB before uploading.`
            ),
    }
  }

  return null
}

function resolveUploadErrorHint(cause, purpose, tx) {
  const code = cause?.code || ''
  if (code === 'MEDIA_TYPE_MISMATCH') {
    return tx(
      'Gợi ý: Nội dung thực tế (magic bytes) bên trong tệp không khớp với phần mở rộng. Hãy xuất lại tệp đúng định dạng gốc thay vì đổi tên đuôi file.',
      'Hint: The actual file signature (magic bytes) does not match its extension. Re-export the file in the proper format instead of renaming the extension.'
    )
  }
  if (code === 'MEDIA_LIMIT') {
    return purpose === 'campaign_import'
      ? tx('Gợi ý: Chỉ nhận .csv / .xlsx ≤ 5 MB.', 'Hint: Only .csv / .xlsx ≤ 5 MB are accepted.')
      : tx(
          'Gợi ý: Chỉ nhận .jpg/.jpeg/.png/.pdf ≤ 10 MB hoặc .mp4 ≤ 20 MB.',
          'Hint: Only .jpg/.jpeg/.png/.pdf ≤ 10 MB or .mp4 ≤ 20 MB are accepted.'
        )
  }
  if (cause?.status === 429 || code === 'MEDIA_QUEUE_LIMIT') {
    return tx(
      'Gợi ý: Hàng đợi tệp chưa xử lý trên hệ thống đã đạt giới hạn (5 tệp/người hoặc 50 tệp/workspace). Hãy thử lại sau vài giây.',
      'Hint: Unprocessed media queue limit reached (5 files/user or 50 files/workspace). Please try again in a few seconds.'
    )
  }
  return ''
}

export default function MediaUpload({ campaignId, teamId, purpose, onAllowed, onPending }) {
  const { tx } = useLanguage()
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
  const uploadVersion = useRef(0)
  const deliveredAsset = useRef(null)
  const activeRule = purpose === 'campaign_import' ? MEDIA_RULES.campaign_import : MEDIA_RULES.creative
  const activeSummary = getRuleSummary(purpose, tx)

  useEffect(() => {
    activeScope.current = scope
    callbacks.current = { onAllowed, onPending }
  }, [scope, onAllowed, onPending])

  useEffect(() => () => {
    uploadVersion.current += 1
    uploadController.current?.abort()
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  useEffect(() => {
    if (!asset || asset.scope !== scope || !['queued', 'scanning', 'uploading'].includes(asset.state)) return
    const controller = new AbortController()
    let timer
    async function poll() {
      try {
        const result = await getMediaAsset(asset.assetId, { signal: controller.signal })
        if (!controller.signal.aborted && activeScope.current === scope) {
          setAsset(current => current?.assetId === asset.assetId ? {
            ...current, ...result, assetId: asset.assetId, scope,
            state: result?.local_validation_only ? 'error' : (result?.state || 'error'),
          } : current)
        }
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause.message)
      }
      if (!controller.signal.aborted) timer = setTimeout(poll, 2000)
    }
    timer = setTimeout(poll, 2000)
    return () => { controller.abort(); clearTimeout(timer) }
  }, [asset, scope])

  useEffect(() => {
    if (asset?.scope !== scope || asset?.state !== 'allowed' || asset?.local_validation_only || !asset?.assetId) return
    if (deliveredAsset.current === asset.assetId) return
    deliveredAsset.current = asset.assetId
    callbacks.current.onAllowed?.({ ...asset, id: asset.assetId, serverState: 'allowed' })
  }, [asset, scope])

  async function upload() {
    uploadController.current?.abort()
    const controller = new AbortController()
    const version = ++uploadVersion.current
    uploadController.current = controller
    setBusy(true); setError(''); setHint(''); callbacks.current.onPending?.()
    try {
      const result = await uploadMedia({ file, campaignId, teamId, purpose, signal: controller.signal })
      if (!controller.signal.aborted && uploadVersion.current === version && activeScope.current === scope) {
        const serverState = result?.state || 'error'
        const nextAsset = { ...result, state: result?.local_validation_only ? 'error' : serverState, serverState, scope,
          filename: file?.name || '', mime: file?.type || '', size: file?.size || 0 }
        setAsset(nextAsset)
      }
    } catch (cause) {
      if (!controller.signal.aborted) {
        if (cause?.status === 502 || cause?.status === 503) {
          setError(tx('Dịch vụ lưu trữ hoặc kiểm tra tệp đang không sẵn sàng. Tệp chưa được duyệt.', 'File storage or inspection is unavailable. The file has not been approved.'))
          setHint(tx('Hãy thử lại sau hoặc báo người quản trị kiểm tra dịch vụ quét dùng chung.', 'Try again later or ask your administrator to check the shared scanning service.'))
        } else {
          setError(cause.message)
          setHint(resolveUploadErrorHint(cause, purpose, tx))
        }
      }
    } finally { if (uploadVersion.current === version) setBusy(false) }
  }

  function handleFileChange(event) {
    uploadVersion.current += 1
    uploadController.current?.abort()
    deliveredAsset.current = null
    setBusy(false)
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

    const validationError = validateFileClient(nextFile, purpose, tx)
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
      <p className="font-medium">{tx('Tải lên Media (Ảnh / Video) & Kiểm duyệt quy tắc', 'Upload Media (Image / Video) & Policy Verification')}</p>
      <div className="flex items-start gap-2 rounded-md border border-info/30 bg-info/10 px-3 py-2 text-xs text-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0 text-info" />
        <div>
          <p className="font-medium text-info">{tx('Quy tắc tệp hợp lệ', 'Valid File Rules')}</p>
          <p className="text-muted-foreground">{activeSummary} {tx('Tệp được cách ly để quét. Chỉ được đính kèm sau khi máy chủ hoàn tất kiểm tra và cho phép dùng.', 'Files are quarantined for scanning. Attachments are enabled only after the server completes checks and permits use.')}</p>
        </div>
      </div>

      <label className="block text-sm">
        {tx('Tệp cần kiểm tra', 'File to inspect')}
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
        {busy ? tx('Đang tải…', 'Uploading…') : tx('Tải lên và kiểm tra', 'Upload and inspect')}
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
