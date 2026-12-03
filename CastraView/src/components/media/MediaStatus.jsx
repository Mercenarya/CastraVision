const labels = {
  uploading: 'Đang tải vào khu cách ly', queued: 'Đang chờ quét', scanning: 'Đang kiểm tra',
  allowed: 'Đã hoàn tất các kiểm tra áp dụng', blocked: 'Đã chặn — không được phép dùng',
  review_required: 'Cần xem xét — chưa được phép dùng', error: 'Quét lỗi — file vẫn bị cách ly',
  cancelled: 'Đã hủy',
}

const reasons = {
  MALWARE_FOUND: 'Phát hiện dấu hiệu mã độc. Không sử dụng tệp này.',
  CONTENT_POLICY_BLOCKED: 'Chữ trích xuất từ tệp vi phạm quy tắc nội dung.',
  SCOPED_CHECKS_COMPLETE: 'Đã hoàn tất những kiểm tra áp dụng cho định dạng tệp này.',
  WORKER_SCAN_ERROR: 'Dịch vụ quét chưa hoàn tất. Tệp vẫn được cách ly.',
  POLICY_CHANGED: 'Quy tắc đã thay đổi; cần quét lại trước khi sử dụng.',
  MEDIA_HASH_MISMATCH: 'Nội dung tệp thay đổi nên kết quả trước không còn hiệu lực.',
  TEXT_POLICY_COVERAGE_LIMIT: 'Chữ trong tệp chưa được kiểm tra đủ; không tự cho phép dùng.',
}

export default function MediaStatus({ asset }) {
  if (!asset) return null
  return <div role="status" className="space-y-2 rounded-lg border border-border bg-muted/20 p-3 text-sm">
    <p className={asset.state === 'blocked' || asset.state === 'error' ? 'text-destructive' : 'text-foreground'}>{labels[asset.state] || 'Chưa xác định kết quả — không sử dụng file'}</p>
    {asset.filename && <p className="break-all text-muted-foreground">{asset.filename} · {asset.sha256?.slice(0, 12)}</p>}
    {reasons[asset.result_code] && <p className="text-sm text-muted-foreground">{reasons[asset.result_code]}</p>}
    {asset.coverage?.audioUnchecked && <p className="text-warning">Âm thanh chưa được kiểm tra.</p>}
    {asset.state === 'review_required' && <p className="text-warning">Ảnh/video chưa có bộ dữ liệu hiệu chỉnh đủ để tự cho phép dùng. Kết quả âm tính không chứng minh file hoàn toàn an toàn.</p>}
  </div>
}
