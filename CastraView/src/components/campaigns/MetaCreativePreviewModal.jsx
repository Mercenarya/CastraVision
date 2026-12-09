import React from 'react'
import { X, Play, Image as ImageIcon, ExternalLink, Film, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useLanguage } from '@/hooks/useLanguage'
import { getSyncedCreativeMedia } from '@/services/metaAdsService'

export function MetaCreativePreviewModal({ item, onClose }) {
  const { tx } = useLanguage()
  if (!item) return null

  const fallbackMedia = !item.image_url && !item.video_url ? getSyncedCreativeMedia(item.creative_id, item.ad_id) : null
  const displayImageUrl = item.image_url || (fallbackMedia?.previewUrl && !String(fallbackMedia?.mime || '').startsWith('video/') ? fallbackMedia.previewUrl : '')
  const isVideo = item.media_type === 'video' || !!item.video_url || !!item.embed_html || String(fallbackMedia?.mime || '').startsWith('video/')

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-2xl rounded-2xl border border-border bg-card shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 border-b border-border bg-card/90">
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-lg ${isVideo ? 'bg-indigo-500/15 text-indigo-400' : 'bg-info/15 text-info'}`}>
              {isVideo ? <Film className="h-5 w-5" /> : <ImageIcon className="h-5 w-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase tracking-wider ${
                  isVideo ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30' : 'bg-info/20 text-info border border-info/30'
                }`}>
                  {isVideo ? tx('Meta Video Creative', 'Meta Video Creative') : tx('Meta Image Creative', 'Meta Image Creative')}
                </span>
                <span className="text-xs text-muted-foreground font-mono">
                  ID: {item.creative_id || item.ad_id}
                </span>
              </div>
              <h3 className="text-sm font-semibold text-foreground truncate mt-0.5">
                {item.title || item.ad_name}
              </h3>
            </div>
          </div>

          <Button variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0 rounded-full">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Modal Media Body */}
        <div className="p-4 overflow-y-auto space-y-4">
          {isVideo ? (
            <div className="space-y-3">
              <div className="relative w-full rounded-xl overflow-hidden bg-black aspect-video flex items-center justify-center border border-border">
                {item.embed_html ? (
                  <div
                    className="w-full h-full flex items-center justify-center [&_iframe]:w-full [&_iframe]:h-full [&_iframe]:border-0"
                    dangerouslySetInnerHTML={{ __html: item.embed_html }}
                  />
                ) : item.video_url ? (
                  <iframe
                    src={`https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(item.video_url)}&show_text=0&width=560`}
                    className="w-full h-full border-0"
                    allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                    allowFullScreen
                    title={item.ad_name || 'Meta Video Player'}
                  />
                ) : (
                  <div className="text-center p-6 space-y-2">
                    <Play className="h-12 w-12 text-indigo-400 mx-auto" />
                    <p className="text-xs text-muted-foreground">{tx(`Video Meta Ads ID: ${item.video_id}`, `Meta Ads Video ID: ${item.video_id}`)}</p>
                  </div>
                )}
              </div>

              {item.video_url && (
                <div className="flex items-center justify-between text-xs p-3 rounded-lg bg-muted/40 border border-border">
                  <span className="text-muted-foreground truncate">
                    {tx('Đường dẫn Facebook Video chính thức', 'Official Facebook Video URL')}
                  </span>
                  <a
                    href={item.video_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-indigo-400 hover:text-indigo-300 font-medium shrink-0 ml-2"
                  >
                    {tx('Xem trên Facebook', 'View on Facebook')} <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative w-full rounded-xl overflow-hidden bg-black/40 border border-border flex items-center justify-center max-h-[420px]">
                {displayImageUrl ? (
                  <img
                    src={displayImageUrl}
                    alt={item.title || item.ad_name}
                    className="w-full max-h-[420px] object-contain rounded-lg"
                  />
                ) : (
                  <div className="p-12 text-center text-muted-foreground">
                    <ImageIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                    <p className="text-xs">{tx('Không có hình ảnh', 'No image available')}</p>
                  </div>
                )}
              </div>

              {displayImageUrl && (
                <div className="flex items-center justify-between text-xs p-3 rounded-lg bg-muted/40 border border-border">
                  <span className="text-muted-foreground truncate">
                    {item.image_url
                      ? tx('Nguồn CDN chính thức: Meta / Facebook Servers', 'Official CDN source: Meta / Facebook Servers')
                      : tx(
                          `Ảnh xem trước từ đề xuất CastraVision${fallbackMedia?.filename ? ` (${fallbackMedia.filename})` : ''}`,
                          `Preview image from CastraVision proposal${fallbackMedia?.filename ? ` (${fallbackMedia.filename})` : ''}`
                        )}
                  </span>
                  {item.image_url && (
                    <a
                      href={item.image_url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-info hover:text-info/80 font-medium shrink-0 ml-2"
                    >
                      {tx('Xem ảnh gốc', 'View original image')} <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Creative Copy & Ad Text */}
          <div className="rounded-xl border border-border bg-muted/20 p-4 space-y-2">
            <span className="text-[11px] font-mono text-muted-foreground uppercase font-semibold block">
              {tx('Nội dung thông điệp quảng cáo (Meta Ad Copy)', 'Meta Ad Copy')}
            </span>
            <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
              {item.body || tx('Không có mô tả bổ sung cho quảng cáo này.', 'No additional description for this ad.')}
            </p>
          </div>

          {/* Ad Hierarchy Info */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border border-border p-3 bg-card space-y-1">
              <span className="text-muted-foreground block text-[11px]">{tx('Chiến dịch liên kết', 'Linked Campaign')}</span>
              <span className="font-semibold text-foreground truncate block">{item.campaign_name || tx('Chiến dịch Meta', 'Meta Campaign')}</span>
            </div>
            <div className="rounded-lg border border-border p-3 bg-card space-y-1">
              <span className="text-muted-foreground block text-[11px]">{tx('Nhóm quảng cáo', 'Ad Set')}</span>
              <span className="font-semibold text-foreground truncate block">{item.adset_name || tx('Nhóm quảng cáo Meta', 'Meta Ad Set')}</span>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-border bg-card/90 flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5 text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            <span>{tx('Xác thực từ Meta Ads API', 'Verified via Meta Ads API')}</span>
          </div>
          <Button variant="outline" size="sm" onClick={onClose}>
            {tx('Đóng', 'Close')}
          </Button>
        </div>
      </div>
    </div>
  )
}

