import { useLanguage } from '@/hooks/useLanguage'

export default function MediaStatus({ asset }) {
  const { tx } = useLanguage()
  if (!asset) return null

  const labels = {
    uploading: tx('Đang tải vào khu cách ly', 'Uploading to quarantine'),
    queued: tx('Đang chờ quét', 'Queued for scanning'),
    scanning: tx('Đang kiểm tra', 'Scanning'),
    allowed: tx('Đã hoàn tất các kiểm tra áp dụng', 'Applicable checks completed'),
    blocked: tx('Đã chặn — không được phép dùng', 'Blocked — not allowed for use'),
    review_required: tx('Cần xem xét — chưa được phép dùng', 'Review required — not yet allowed for use'),
    error: tx('Quét lỗi — file vẫn bị cách ly', 'Scan error — file remains quarantined'),
    cancelled: tx('Đã hủy', 'Cancelled'),
  }

  const reasons = {
    VISUAL_POLICY_BLOCKED: tx('Phát hiện hình ảnh vi phạm quy tắc, bao gồm ảnh để lộ ngực theo chính sách của dự án.', 'Detected a visual policy violation, including exposed chest under the project policy.'),
    MALWARE_FOUND: tx('Phát hiện dấu hiệu mã độc. Không sử dụng tệp này.', 'Malware signature detected. Do not use this file.'),
    CONTENT_POLICY_BLOCKED: tx('Chữ trích xuất từ tệp vi phạm quy tắc nội dung.', 'Extracted text violates content policy rules.'),
    SCOPED_CHECKS_COMPLETE: tx('Đã hoàn tất những kiểm tra áp dụng cho định dạng tệp này.', 'Completed all checks applicable to this file format.'),
    WORKER_SCAN_ERROR: tx('Dịch vụ quét chưa hoàn tất. Tệp vẫn được cách ly.', 'Scanning service did not complete. File remains quarantined.'),
    POLICY_CHANGED: tx('Quy tắc đã thay đổi; cần quét lại trước khi sử dụng.', 'Policy rules changed; rescan required before use.'),
    MEDIA_HASH_MISMATCH: tx('Nội dung tệp thay đổi nên kết quả trước không còn hiệu lực.', 'File content changed, invalidating the previous scan result.'),
    TEXT_POLICY_COVERAGE_LIMIT: tx('Chữ trong tệp chưa được kiểm tra đủ; không tự cho phép dùng.', 'Text in file was not sufficiently verified; automatic approval denied.'),
  }

  return <div role="status" className="space-y-2 rounded-lg border border-border bg-muted/20 p-3 text-sm">
    <p className={asset.state === 'blocked' || asset.state === 'error' ? 'text-destructive' : 'text-foreground'}>{labels[asset.state] || tx('Chưa xác định kết quả — không sử dụng file', 'Result undetermined — do not use file')}</p>
    {asset.filename && <p className="break-all text-muted-foreground">{asset.filename} · {asset.sha256?.slice(0, 12)}</p>}
    {reasons[asset.result_code] && <p className="text-sm text-muted-foreground">{reasons[asset.result_code]}</p>}
    {asset.coverage?.audioUnchecked && <p className="text-warning">{tx('Âm thanh chưa được kiểm tra.', 'Audio has not been checked.')}</p>}
    {asset.state === 'review_required' && <p className="text-warning">{tx('Ảnh/video chưa có bộ dữ liệu hiệu chỉnh đủ để tự cho phép dùng. Kết quả âm tính không chứng minh file hoàn toàn an toàn.', 'Image/video lacks sufficient calibration dataset for automatic approval. A negative result does not prove the file is completely safe.')}</p>}
  </div>
}
