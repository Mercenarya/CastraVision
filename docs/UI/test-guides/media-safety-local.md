# Kiểm thử chốt file nội bộ — bản 1

Chạy tại root repository chứa bản sửa mới. Các helper chỉ chấp nhận stack `CastraVision-media-safety-test`, API `127.0.0.1:48321`, DB `127.0.0.1:48322`; không đọc `.env` hay nhận URL hosted. Dùng Python của môi trường ảo dự án. Không dùng tài khoản thật.

Bản siết ngày 11/12/2026: xem [hướng dẫn dùng chung](content-safety-shared-server.md). `queued/scanning` không được chuyển thành `allowed` trên frontend; ảnh lộ ngực thuộc quy tắc chặn, ảnh không có phát hiện vẫn cần xem xét. Kiểm tra từ cấm và ảnh mới bằng `python -m docs.UI.demo.verify_strict_content_local` và helper `media_safety_local` (có tùy chọn `--image-fixture` cho một JPEG local đã được phép kiểm thử).

## Chuẩn bị stack riêng

```powershell
python -m docs.UI.demo.prepare_media_local --confirm CastraVision-media-safety-test --start
npx --yes supabase@2.121.0 test db --workdir .tmp/media-safety-test
docker build -f workers/media/Dockerfile -t castravision-media:local .
```

Không dùng `db reset --linked`. Chỉ khi cần làm sạch **stack thử riêng**, xác nhận label container trước rồi mới dùng `db reset --local --workdir .tmp/media-safety-test`. Lệnh này xóa tài khoản/dữ liệu thử trong stack đó.

Khởi động ClamAV trong mạng riêng, không publish cổng:

```powershell
docker network create castravision-media-private
docker run -d --name castravision-media-clam --network castravision-media-private --memory 1500m --cpus 1 clamav/clamav@sha256:cc5dfc094ba3afcec914ce00a860e9263d24ac6625131fc69c943cdd2bae5f56
```

Nếu network/container đã có thì kiểm tra và dùng lại, không tạo trùng. Đợi daemon sẵn sàng. Khi Freshclam cập nhật mà daemon vẫn giữ signature cũ, dùng `docker exec castravision-media-clam clamdscan --reload`; worker từ chối signature cũ hơn 48 giờ hoặc không xác định được tuổi.

## Kiểm thử thật

```powershell
python -m docs.UI.demo.media_safety_local --confirm CastraVision-media-safety-test
python -m unittest workers.media.tests.test_scanners workers.media.tests.test_worker
docker run --rm --network castravision-media-private -e MEDIA_REAL_ENGINES=1 -e MEDIA_CLAM_HOST=castravision-media-clam --memory 1g --cpus 1 --read-only --tmpfs /tmp:size=256m --entrypoint python castravision-media:local -m unittest workers.media.tests.test_real_engines -v
```

Helper tích hợp tạo user/workspace/Team/campaign **local** mới, cấp JWT thật và chạy API/worker. Nó dừng API/worker thử khi xong nhưng giữ container đã dừng để kiểm tra; trước khi chạy lại, kiểm tra rồi xóa riêng `castravision-media-qa-worker` và `castravision-media-qa-decoder`. Không xóa container hay volume của stack khác.

Kết quả cần thấy: CSV sạch `allowed`, nhập 201; EICAR `MALWARE_FOUND`; ảnh có chữ trong corpus `CONTENT_POLICY_BLOCKED`; ảnh Employee không có vi phạm văn bản vẫn `review_required`; Employee/Leader/MM đúng phạm vi đọc được; người ngoài/System Admin không có quyền tenant bị 403. File bị chặn/chờ xem xét không cấp link tải.

Các kiểm tra bổ sung sau khi đã có fixture local:

```powershell
python -m docs.UI.demo.verify_media_access_local --confirm CastraVision-media-safety-test
python -m docs.UI.demo.verify_media_claim_race_local --confirm CastraVision-media-safety-test
python -m docs.UI.demo.verify_media_cancel_race_local --confirm CastraVision-media-safety-test
python -m docs.UI.demo.verify_media_cleanup_local --confirm CastraVision-media-safety-test
python -m docs.UI.demo.media_cleanup_local --confirm CastraVision-media-safety-test
```

Hai helper đầu kiểm tra fixture được sinh bởi bài thử, không phải tài khoản thật. Helper access đặt lại mật khẩu của **user fixture local** để nhận phiên mới; không dùng cho user dự án thật. Cleanup mặc định chỉ đếm; thêm `--apply` mới xóa object private đã xác minh stale hơn một giờ. Không chạm file đang `allowed`, `queued` hoặc `scanning`.

## Mở giao diện thử riêng

```powershell
python -m docs.UI.demo.start_media_preview --confirm CastraVision-media-safety-test
python -m docs.UI.demo.start_media_workers_local --confirm CastraVision-media-safety-test
```

Frontend thử: `http://127.0.0.1:4873`; backend thử: `4880`. Helper preview tạo phiên thử riêng trong `.tmp/media-browser-session.json`, không in token/mật khẩu; đây là dữ liệu nhạy cảm local, không commit, chia sẻ hoặc để Vite phục vụ công khai. Quá trình QA của agent đã xóa file này khi xong. Helper không thay đổi frontend/backend đang chạy ở cổng chính.

Trong Manager: chọn Nhập dữ liệu chiến dịch → chọn campaign → chọn CSV → Tải lên và kiểm tra → đợi kết quả → xem trước → nhập → kiểm tra lịch sử. Trong Xưởng nội dung: upload PNG minh họa có chữ vi phạm và kiểm tra trạng thái chặn. Không bấm sinh nội dung AI trả phí để kiểm tra scanner.

## Worker dùng chung sau cutover

`compose.media.yml` mô tả một orchestrator và decoder tách biệt. Cấu hình riêng: `MEDIA_WORKER_DSN`, `MEDIA_SUPABASE_URL`, `MEDIA_STORAGE_KEY`, `MEDIA_WORKER_ID`. Không đưa key server vào frontend/Git. Chạy Compose với một file env trống riêng hoặc cơ chế inject process environment, tránh tự động đọc `.env` gốc khi đang test. `docker compose --env-file <empty-file> -f compose.media.yml up -d` chỉ thực hiện khi đã cấp đủ cấu hình đúng môi trường.

Một máy trung tâm phải bật worker thì hàng đợi mới được xử lý; các thành viên không cần cài OCR/model riêng. Máy đó tắt thì file tiếp tục chờ/cách ly, không tự được cho phép dùng. Quy trình hosted vẫn cần duyệt riêng như báo cáo nghiệm thu.
