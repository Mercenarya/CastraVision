import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { cancelMediaAsset, getMediaAsset, uploadMedia } from '@/services/mediaService'
import MediaStatus from './MediaStatus'

export default function MediaUpload({ campaignId, teamId, purpose, onAllowed, onPending }) {
  const [file, setFile] = useState(null)
  const [asset, setAsset] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const uploadController = useRef(null)
  const scope = `${campaignId || ''}:${teamId || ''}:${purpose}`
  const activeScope = useRef(scope)
  const callbacks = useRef({ onAllowed, onPending })
  useEffect(() => {
    activeScope.current = scope
    callbacks.current = { onAllowed, onPending }
  }, [scope, onAllowed, onPending])
  useEffect(() => () => uploadController.current?.abort(), [])
  useEffect(() => {
    if (!asset?.assetId || asset.scope !== scope || !['queued', 'scanning'].includes(asset.state)) return undefined
    const controller = new AbortController()
    let timer, stopped = false
    async function poll() {
      if (document.hidden) { timer = setTimeout(poll, 2000); return }
      try {
        const current = await getMediaAsset(asset.assetId, { signal: controller.signal })
        if (stopped) return
        setAsset({ ...current, assetId: asset.assetId, scope })
        if (current.state === 'allowed') callbacks.current.onAllowed?.(current)
        // Updating asset state schedules the next polling effect only while pending.
        else if (current.state === asset.state && ['queued', 'scanning'].includes(current.state)) timer = setTimeout(poll, 2000)
      } catch (cause) {
        if (!stopped) { setError(cause.message); timer = setTimeout(poll, 5000) }
      }
    }
    poll()
    return () => { stopped = true; clearTimeout(timer); controller.abort() }
  }, [asset?.assetId, asset?.state, asset?.scope, scope])
  async function upload() {
    uploadController.current?.abort()
    const controller = new AbortController()
    uploadController.current = controller
    setBusy(true); setError(''); callbacks.current.onPending?.()
    try {
      const result = await uploadMedia({ file, campaignId, teamId, purpose, signal: controller.signal })
      if (activeScope.current === scope) setAsset({ ...result, scope })
    } catch (cause) { if (!controller.signal.aborted) setError(cause.message) }
    finally { setBusy(false) }
  }
  return <section className="space-y-3 rounded-lg border border-border p-3">
    <p className="font-medium">Kiểm tra tệp trước khi sử dụng</p>
    <p className="text-sm text-muted-foreground">File được cách ly để quét mã độc và nội dung. Quét lỗi hoặc chưa đủ kiểm tra sẽ không được dùng.</p>
    <label className="block text-sm">Tệp cần kiểm tra<input type="file" className="mt-2 block w-full rounded-lg border border-border p-3" accept={purpose === 'campaign_import' ? '.csv,.xlsx' : '.jpg,.jpeg,.png,.pdf,.mp4'} onChange={event => { setFile(event.target.files?.[0] || null); setAsset(null); callbacks.current.onPending?.() }} /></label>
    <Button type="button" disabled={!file || busy || (!campaignId && !teamId)} onClick={upload}>{busy ? 'Đang tải…' : 'Tải lên và kiểm tra'}</Button>
    {asset?.scope === scope && <MediaStatus asset={asset} />}
    {asset?.scope === scope && asset.state === 'queued' && <Button type="button" variant="outline" onClick={async () => {
      try { const result = await cancelMediaAsset(asset.assetId); setAsset({ ...result, assetId: asset.assetId, scope }); callbacks.current.onPending?.() }
      catch (cause) { setError(cause.message) }
    }}>Hủy tệp chờ quét</Button>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </section>
}
