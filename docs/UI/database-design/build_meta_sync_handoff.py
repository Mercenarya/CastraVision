"""Build a Vietnamese, evidence-bounded handoff from the captured catalog."""
import json
import subprocess
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Table, TableStyle, Spacer

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
OUT = HERE / '2026-12-03-hosted'
DATA = json.loads((OUT / 'hosted-schema-metadata.json').read_text(encoding='utf-8'))
TABLES = {t['schema'] + '.' + t['name']: t for t in DATA['tables']}
BASE = json.loads((HERE / 'schema-inventory.json').read_text(encoding='utf-8'))['tables']
STEM = 'Bao-cao-gui-nhom-truong-Meta-Ads-Supabase-2026-12-03'

INTRO = '''# Báo cáo bàn giao: độ lệch giữa Meta Ads, code và Supabase

Ngày lập: 03/12/2026. Người nhận: nhóm trưởng và thành viên phụ trách Meta Ads / Database.

## 1. Nội dung có thể gửi ngay cho nhóm trưởng

Đã đối chiếu main tại commit 198538f với catalog Supabase thật. Hosted có 5 bảng Meta Ads, 9 cột bổ sung trong campaigns, 5 cột bổ sung trong ad_contents và bảng workspace_env_settings. Các DDL tương ứng chưa thấy trong 26 migration của main. Lịch sử hosted có 18 phiên bản, chưa có bản ghi xác định phần Meta mới; chưa xác định được SQL gốc, người thực hiện và thời điểm áp dụng.

Code Meta trên main vẫn đọc/ghi config/meta_campaigns_store.json, chưa nối các endpoint hiện tại với các bảng Meta này. Ngoài ra có sai khác ID ngoài Meta với UUID nội bộ, targeting dạng text với JSONB, field sản phẩm chưa có nơi lưu riêng và thiếu mô hình lưu hiệu suất theo ad/ad set. Vì vậy có schema trên hosted chưa đồng nghĩa giao diện đã lưu/đọc Supabase hoặc đồng bộ Meta thành công.

Đề nghị cung cấp migration SQL gốc và commit/nhánh chứa phần backend mới nếu có. Sau đó thống nhất contract, rà quyền theo Workspace/Team và kiểm thử persistence, tenant isolation, lỗi đồng bộ trước khi mở thao tác quảng cáo thật.

## 2. Phạm vi và độ chắc chắn của bằng chứng

- Snapshot database chỉ lấy metadata: tên bảng/cột, kiểu, nullable, PK/FK/UQ, tên CHECK, index, RLS và tên/role/command của policy. Không đọc dòng nghiệp vụ, mật khẩu, token, payload quảng cáo, .env hay nội dung cấu hình mã hóa.
- Snapshot tại 2026-12-03T15:04:57.387697+00:00, tương ứng 22:04:57 ngày 03/12/2026 theo Asia/Bangkok.
- HEAD và origin/main trong lần đối chiếu: 198538fee579c4075f99041ffcaa3f7a59464884. Fetch không tìm thấy main mới hơn tại thời điểm kiểm tra; đây không phải cam kết main sẽ không đổi sau đó.
- Hosted có 47 bảng, 432 cột, 98 FK ở public/platform_private/membership_private. Tổng này bao gồm bảng Django/framework cũ; không phải 47 bảng mới của ứng dụng.
- 5 bảng Meta có tổng cộng 80 cột. Cộng 14 cột mở rộng và 7 cột workspace_env_settings là 101 cột liên quan cần xem xét trong đợt đối chiếu này, không phải 101 cột đã xác minh mới được tạo trong ngày.
- Phát hiện đường code là kết quả đọc source; chưa chạy thử ghi các endpoint Meta, chưa gọi Meta API, chưa kiểm thử quyền/RLS đầy đủ cho 5 bảng mới.
- Mã main và working tree có khác biệt: decorator require_scoped_connector trả 503 đang được gắn vào endpoint trong thay đổi local; main có module guard nhưng chưa gắn decorator đó vào meta_ads_api.py. Không trình bày guard local là bản đã triển khai trên máy cả nhóm.

## 3. Schema đã thấy trên Supabase thật

### 3.1. Năm bảng Meta

| Bảng | Số cột | Vai trò quan sát từ cấu trúc |
|---|---|---|
| meta_ad_accounts | 10 | Liên kết Workspace với ad account, page, pixel và trạng thái token; không có cột access token trong bảng này |
| meta_ad_sets | 21 | Ad set, campaign nội bộ/Meta, ngân sách, targeting, lịch chạy và đồng bộ |
| meta_ad_creatives | 19 | Creative, nội dung, CTA, media và liên kết ad_contents |
| meta_ads | 17 | Ad, liên kết ad set/creative/nội dung và ID Meta |
| meta_sync_logs | 13 | Nhật ký yêu cầu/kết quả đồng bộ theo Workspace và actor |

### 3.2. Các cột bổ sung

campaigns: ad_account_id, meta_campaign_id, objective, daily_budget, lifetime_budget, sync_status, last_synced_at, sync_error_log, deleted_at.

ad_contents: meta_creative_id, meta_ad_id, sync_status, last_synced_at, sync_error_log.

workspace_env_settings: id, workspace_id, encrypted_payload, configured_keys, updated_by, created_at, updated_at. Có cột tên encrypted_payload không đủ chứng minh đã mã hóa đúng, có xoay khóa hoặc đã giới hạn quyền đọc; chưa đọc giá trị và chưa kiểm tra triển khai mã hóa trong đợt này.

### 3.3. Quan hệ cần hiểu đúng

- campaigns.id, meta_ad_sets.id, meta_ads.id và meta_ad_creatives.id là UUID nội bộ. Các meta_*_id là ID bên ngoài dạng text.
- meta_ad_sets.campaign_id tham chiếu campaigns.id; meta_ads.adset_id tham chiếu meta_ad_sets.id; meta_ads.creative_id tham chiếu meta_ad_creatives.id.
- meta_ad_creatives.ad_content_id và meta_ads.ad_content_id tham chiếu ad_contents.id.
- campaigns.ad_account_id là text, không có FK quan sát được tới meta_ad_accounts.ad_account_id. meta_ad_sets.meta_campaign_id cũng là text, không có FK tương ứng tới campaigns.meta_campaign_id.
- meta_sync_logs.entity_id là UUID nhưng không có FK đa hình tới từng loại entity. Cần kiểm tra entity_type và phạm vi bằng code/RPC; không vẽ thành FK vật lý.
- FK workspace_id và FK entity độc lập chưa tự chứng minh entity cùng Workspace. Cần kiểm tra composite constraint/trigger/RPC và policy predicates trước khi kết luận tenant isolation đã đạt.
- Bật RLS là điều kiện cần. Snapshot không thu thập đầy đủ biểu thức USING/WITH CHECK, body RPC/trigger hay grants, nên chưa thể chốt bộ quyền đã an toàn hoàn toàn.

## 4. Đường chạy code hiện tại và vị trí bằng chứng

### 4.1. Luồng source hiện tại

Giao diện ManagerCampaigns / LeaderCampaigns / EmployeeMetaCampaigns → services/metaAdsService.js → marketing/meta-hierarchy/... → CastraServices/meta_ads_api.py → _load_store / _save_store → config/meta_campaigns_store.json.

Đây là luồng trong source; ở working tree hiện tại, guard local có thể chặn trước khi chạy handler. Không coi đây là bằng chứng đã thực thi thành công trên runtime đang deploy.

### 4.2. Đường dự kiến cần nối

Giao diện → service/DTO thống nhất → API kiểm tra JWT, Workspace, Team và action → repository/RPC có quyền hẹp → bảng Supabase. Một dịch vụ đồng bộ riêng gọi Meta theo tài khoản đã xác minh cho Workspace → cập nhật sync_status và meta_sync_logs → API trả dữ liệu thật/không có dữ liệu/lỗi đúng bản chất.

Đường dự kiến là đề xuất bàn giao, chưa được triển khai trong tác vụ xuất báo cáo.

### 4.3. Source đã đối chiếu

| File và vị trí working tree | Bằng chứng |
|---|---|
| CastraServices/meta_ads_api.py:50 | STORE_PATH trỏ tới meta_campaigns_store.json |
| CastraServices/meta_ads_api.py:691 | _get_live_meta_dataset bắt đầu bằng canonical dataset rồi hợp nhất một phần dữ liệu campaign từ Graph API |
| CastraServices/meta_ads_api.py:747 | _load_store đọc file; chỉ nhận list có ít nhất 5 campaign; nếu không sẽ khởi tạo lại nguồn fallback |
| CastraServices/meta_ads_api.py:764 | _save_store ghi JSON; bắt lỗi và chỉ log, không ném lại cho caller |
| CastraServices/meta_ads_api.py:780 | GET hierarchy đọc kho JSON, dựng cây và summary |
| CastraServices/meta_ads_api.py:903 | Campaign CRUD thao tác kho; có nhánh gọi Meta rồi ghi file |
| CastraServices/meta_ads_api.py:1067 | Ad set CRUD vẫn dùng kho; POST tạo object trong file |
| CastraServices/meta_ads_api.py:1182 | Ad CRUD vẫn dùng kho; POST tạo object trong file |
| CastraServices/meta_connector_safety.py:8 | Guard trả 503 META_WORKSPACE_CONNECTION_REQUIRED; được gắn tại working tree, chưa gắn trong main |
| CastraServices/urls.py:21-27 | Routes hierarchy, campaign, adset, ad |
| CastraView/src/services/metaAdsService.js | Client gửi name/objective/status/targeting/product fields và ID text vào các route trên |
| CastraView/src/components/campaigns/MetaAdsHierarchyModal.jsx | Form và bảng dùng campaign_name, adset_name, product_* và số liệu summary |

Các số dòng trên là working tree tại lần kiểm tra; có thể đổi khi nhóm merge. Các đoạn đọc/ghi file cũng có trên main, nhưng decorator guard và content-policy có khác biệt local.

## 5. Đối chiếu field UI/API với database

Phân loại: KHỚP CẤU TRÚC nghĩa là có cột tương ứng, chưa chứng minh API đã ghi vào; CHUYỂN ĐỔI nghĩa là cần adapter/contract rõ ràng; THIẾU nghĩa là chưa thấy nơi lưu riêng hoặc chưa đủ độ chi tiết.

| Nhóm | Field UI/API | Field database / xử lý | Kết luận |
|---|---|---|---|
| Campaign | campaign_id | campaigns.meta_campaign_id | CHUYỂN ĐỔI: ID Meta text, không thay campaigns.id UUID |
| Campaign | campaign_name / request name | campaigns.name | KHỚP CẤU TRÚC; cần đổi alias khi serialize |
| Campaign | objective | campaigns.objective | KHỚP CẤU TRÚC; cần thống nhất tập giá trị |
| Campaign | status | campaigns.status | CHUYỂN ĐỔI: campaign nội bộ đang có workflow; cần tách/định nghĩa với ACTIVE/PAUSED/DRAFT của Meta |
| Campaign | budget / daily_budget / lifetime_budget | campaigns.budget / daily_budget / lifetime_budget | CHUYỂN ĐỔI: budget tổng khác ngân sách ngày/trọn đời; không đồng nhất tùy tiện |
| Campaign | ad_account_id | campaigns.ad_account_id; meta_ad_accounts.ad_account_id | Có cột text, chưa có FK giữa hai cột; cần xác minh binding Workspace |
| Ad set | adset_id | meta_ad_sets.meta_adset_id | CHUYỂN ĐỔI: khác id UUID nội bộ |
| Ad set | adset_name / request name | meta_ad_sets.name | KHỚP CẤU TRÚC; đổi alias |
| Ad set | request campaign_id | meta_ad_sets.campaign_id và meta_campaign_id | Phân giải ID Meta thành UUID campaign trong đúng Workspace |
| Ad set | targeting / targeting_summary | meta_ad_sets.targeting JSONB | CHUYỂN ĐỔI: text mô tả không tương đương cấu trúc targeting gửi Meta |
| Ad set | optimization_goal / billing_event / start_time / end_time | Cùng tên trong meta_ad_sets | Có ở DB; cần quyết định nhập/suy ra và validation trong form/API |
| Ad | ad_id | meta_ads.meta_ad_id | CHUYỂN ĐỔI: khác id UUID nội bộ |
| Ad | ad_name / request name | meta_ads.name | KHỚP CẤU TRÚC; đổi alias |
| Ad | request adset_id | meta_ads.adset_id và meta_adset_id | Phân giải UUID/text đúng Workspace |
| Creative | headline / title / body | meta_ad_creatives.title / body | CHUYỂN ĐỔI: hợp đồng field và liên kết creative/ad_contents chưa nối |
| Creative | cta | meta_ad_creatives.cta_type | CHUYỂN ĐỔI: chữ CTA hiển thị khác enum hành động Meta |
| Creative | image_url / video_url / thumbnail_url | media_url / video_id / image_hash | Chỉ khớp một phần; video_id không phải URL video; thumbnail cần quy tắc/nguồn riêng |
| Creative | creative_type / media_type | Chưa có cột chuyên biệt tương ứng | THIẾU contract; không tự suy loại media từ đuôi URL rồi coi là chắc chắn |
| Product | product_name | Chưa có cột sản phẩm riêng trong 5 bảng Meta | THIẾU; không tự nhét vào tên ad/creative rồi coi là cùng thực thể |
| Product | request sku / product_sku | Chưa có cột tương ứng | THIẾU |
| Product | request price / product_price | Chưa có cột tương ứng | THIẾU; phải chốt có thực sự cần lưu dữ liệu sản phẩm hay chỉ hiển thị catalog ngoài |
| Chỉ số | spend/impressions/clicks/conversions/revenue | campaign_performance ở mức campaign/ngày/kênh | Có cột nhưng không đủ lưu số liệu theo từng ad/ad set |
| Chỉ số | reach | Không có cột reach trong campaign_performance hoặc 5 bảng Meta | THIẾU trong snapshot; reach cũng không được cộng tùy tiện qua tập người dùng trùng nhau |
| Chỉ số | ctr/cpa/roas/cpc/cpm | Tính từ số liệu gốc đúng scope | Không lấy mean của tỷ lệ từng dòng; cpc/cpm chưa có cột riêng trong bảng hiệu suất |
| Summary | total_* / avg_* | Projection/aggregation | Không phải cột cùng tên trên campaigns; cần thống nhất kỳ ngày, tiền tệ và cấp thống kê |
| UI | toggle_active / delivery_status / period | Suy ra từ status/effective_status và thời gian | Không cần tạo cột chỉ vì component có field đó |
| Sync | meta_synced | sync_status + last_synced_at + nhật ký | Một boolean response không thay được trạng thái đồng bộ bền vững |
| Scope | workspace_id / team_id | Quan hệ tenant và Team trong DB | API phải xác định/check bằng identity và membership; không tin ID client tự gửi |

Lưu ý về targeting, CTA, ngân sách: đây là các khác biệt cấu trúc quan sát từ source và DB; chưa đối chiếu toàn bộ quy cách Meta API hiện hành, nên chưa chốt payload sản xuất hoặc đơn vị tiền nhỏ nhất theo từng loại tiền.

## 6. Vấn đề và tác động cần xử lý theo thứ tự

| Mã | Ưu tiên đề xuất | Phát hiện | Tác động / điều kiện nghiệm thu |
|---|---|---|---|
| META-01 | P0 trước cutover | Hosted có schema nhưng thiếu DDL tái lập trong main | Clone/reset không tái tạo Meta schema. Cần SQL gốc hoặc migration tái lập được review, chạy sạch local |
| META-02 | P0 trước mở connector | Kho JSON và tài khoản cấu hình dùng chung không gắn Workspace/Team trong đường persistence | Chưa chứng minh tenant isolation. Phải có binding tài khoản, quyền action và test chéo tenant/Team |
| META-03 | P0 trước mở connector | Canonical fallback có thể được trả với is_live=true/source_mode=live | Không được coi là số liệu Meta đã xác minh; tách trạng thái unconfigured/cached/live/error rõ ràng |
| META-04 | P1 | CRUD không ghi các bảng Meta | Reload/máy khác không chứng minh persistence Supabase. Test row thực, UUID, actor và scope |
| META-05 | P1 | ID text/UUID và field alias chưa có contract | Sai FK, ghi nhầm entity. Có DTO và phép phân giải hai chiều, test ID không tồn tại/trái Workspace |
| META-06 | P1 | _load_store yêu cầu ít nhất 5 campaign mới dùng file | Dataset hợp lệ dưới 5 campaign có thể bị thay bằng nguồn khởi tạo; bỏ quy tắc số lượng này khi bỏ kho cũ |
| META-07 | P1 | _save_store nuốt lỗi ghi file; caller có thể trả success | Phải phản ánh lỗi persistence đúng; không thông báo lưu thành công khi chưa lưu |
| META-08 | P1 | Campaign update có nhánh fallback thành công dù Meta lỗi; adset/ad POST và DELETE không đồng nghĩa gọi Meta tương ứng | Tách saved_local/pending_sync/synced/failed; thông báo không được khẳng định thao tác Meta thành công |
| META-09 | P1 | Chưa có ad/ad-set daily metrics trong snapshot | Không hiển thị số liệu campaign làm số liệu từng ad; chốt mô hình observations và khóa chống nhập trùng |
| META-10 | P1 | Quyền RLS/grant/RPC của bảng mới chưa được kiểm thử | Bật RLS không đủ. Test Employee/Leader/MM/System Admin, anon và UUID Workspace khác |
| META-11 | P2 | Product/media field chưa có nơi lưu/contract phù hợp | Chốt nghiệp vụ sản phẩm, nguồn catalog và dữ liệu media; không thêm cột ngẫu nhiên để chiều UI |
| META-12 | P1 | Chưa có bằng chứng idempotency/khóa khi sửa kho JSON hoặc retry sync | Kiểm thử double click, retry timeout, concurrency; không tạo trùng quảng cáo thật |

Các ưu tiên trên là đề xuất quản lý rủi ro, không phải mức độ lỗ hổng đã khai thác. Không gọi Meta hoặc ghi dữ liệu thật trong lần kiểm tra này.

## 7. Những việc cần nhóm trưởng xác nhận/cung cấp

1. SQL/migration gốc tạo 5 bảng Meta, mở rộng campaigns/ad_contents và tạo workspace_env_settings; nếu nằm ở nhánh khác, gửi tên nhánh và commit cụ thể.
2. Phần DDL được chạy bằng CLI migration, SQL Editor hay công cụ nào; có chủ ý dùng history thiếu không; ai chịu trách nhiệm baseline/reconciliation.
3. Backend Meta mới đã có ở commit khác chưa; nếu có, cần đối chiếu thay vì viết trùng subsystem.
4. Campaign nội bộ và Meta Campaign là một thực thể hay hai thực thể liên kết; chốt ý nghĩa status/budget/objective cho cả hai.
5. Một Workspace có bao nhiêu ad account; ai được kết nối; Team được xem/thao tác campaign Meta theo quy tắc nào.
6. Vai trò Employee/Leader/MM được tạo, cập nhật, xóa hoặc chỉ xem những cấp campaign/ad set/ad nào; không mặc định quyền CRUD cũ là quy tắc đã duyệt.
7. Phạm vi sync: pull một chiều, push có duyệt hay hai chiều; chủ thể nào là nguồn chuẩn cho từng field; xử lý xung đột khi sửa trực tiếp trên Meta.
8. Sản phẩm/SKU/giá có thuộc phạm vi đồ án và có nguồn catalog chính thức không; nếu không, loại phần minh họa khỏi luồng được gọi là dữ liệu thật.
9. Cần báo cáo số liệu ở cấp campaign, ad set hay ad; khoảng ngày, timezone, tiền tệ và ý nghĩa conversion/revenue thống nhất.
10. Cách vận hành credential: quyền đọc tối thiểu, nơi mã hóa/giải mã, key rotation và redaction payload/log. Không gửi token, app secret hoặc mật khẩu qua báo cáo/chat.

## 8. Kế hoạch khắc phục đề xuất, chưa thực thi

1. Nhận SQL gốc và đối chiếu catalog: bảng, cột, default, CHECK, index, policy, grant, function và trigger; không chỉ dựa tên cột trong snapshot.
2. Hoàn thiện migration tái lập trên database local trống. Xử lý thứ tự/backfill/nullable có chủ đích; không chạy lại init lên hosted, không dùng repair để che schema drift chưa hiểu.
3. Chốt contract UUID/Meta ID, field mapping, status, tiền tệ, lịch chạy và quyền từng role. Lập fixture riêng, không dùng dữ liệu doanh nghiệp thật để thử thao tác quảng cáo.
4. Thay đường persistence JSON bằng repository/RPC hẹp có scope. Chỉ mở guard sau khi binding tài khoản và kiểm thử trái quyền đạt.
5. Tách sync adapter có trạng thái và idempotency. Database transaction không thể tự rollback một lệnh đã thành công trên Meta; cần retry/reconciliation và trạng thái trung gian rõ ràng.
6. Bổ sung mô hình metrics đúng cấp thống kê và audit đã redaction; đồng bộ UI theo DTO đã chốt, không tạo số liệu giả khi upstream lỗi.
7. Chạy kiểm thử local và sandbox/tài khoản test được phép. Trình migration, dữ liệu ảnh hưởng, rollout và rollback cụ thể trước khi xin duyệt hosted riêng.

## 9. Checklist nghiệm thu để gọi là đồng bộ hoàn chỉnh

- Database local trống dựng đủ schema từ migration đã commit; schema sau replay được đối chiếu với baseline hosted đã chốt.
- Tạo/sửa entity qua UI → có row đúng bảng Supabase → reload/phiên khác có quyền vẫn đọc được; không còn dùng JSON làm nguồn chuẩn của luồng này.
- Campaign/ad set/ad dùng đúng UUID nội bộ và Meta ID; target thiếu hoặc khác tenant/Team bị từ chối.
- Employee không sửa khi chỉ được xem; Leader không vượt Team; MM không vượt doanh nghiệp; System Admin không tự có quyền nội dung tenant.
- Unconfigured/Meta timeout/token hết hạn/quyền thiếu/persistence fail đều trả trạng thái đúng; không fallback canonical thành live.
- Retry cùng thao tác không tạo trùng; lỗi giữa hai hệ thống có trạng thái phục hồi; sync_status và log khớp kết quả.
- Campaign/ad-set/ad metrics có provenance, time range và currency; CPA/ROAS lấy từ tổng raw metrics; mẫu số 0 hiển thị chưa xác định.
- Không chứa secret trong frontend, response, file export, sync payload log hoặc Git; RLS/grants/SECURITY DEFINER được kiểm tra riêng.
- Kiểm thử role, cross-tenant, concurrency, rollback và browser evidence được ghi kèm môi trường và thời điểm chạy.

## 10. Những điều chưa được xác minh

- Chưa biết SQL gốc, thời điểm, tác giả hay đầy đủ logic tạo schema Meta trên hosted.
- Chưa kiểm tra dữ liệu hàng, giá trị thực, record count hoặc tình trạng sync hiện tại.
- Chưa kiểm thử trực tiếp Meta API, quyền tài khoản quảng cáo và đồng bộ đọc/ghi sandbox.
- Chưa chứng minh đầy đủ expression RLS, quyền grant, trigger/RPC và cơ chế mã hóa của các bảng mới.
- Chưa kết luận ứng dụng đang deploy có trùng main hay working tree hiện tại.
- Không kết luận các migration vắng trong history chưa từng được chạy thủ công bằng SQL tương đương.

## 11. Phụ lục: trường và ràng buộc quan sát được

NOT NULL là thuộc tính database, không tự có nghĩa client phải truyền vì snapshot không thu thập default/identity/generated expressions. PK/FK/UQ dưới đây là thành phần của constraint; UQ ghép không làm từng cột thành duy nhất.
'''


def get_main_paths():
    text = subprocess.check_output(['rtk','proxy','git','ls-tree','-r','--name-only',
                                    'origin/main','--','supabase/migrations'],cwd=ROOT,text=True)
    return [x for x in text.splitlines() if x.endswith('.sql')]


def build():
    lines = INTRO.strip().splitlines()
    names = ['public.meta_ad_accounts','public.meta_ad_sets','public.meta_ad_creatives',
             'public.meta_ads','public.meta_sync_logs','public.campaigns',
             'public.ad_contents','public.workspace_env_settings','public.campaign_performance']
    for name in names:
        t = TABLES[name]
        lines.extend(['',f'### {name}', '', '| Cột | Kiểu PostgreSQL | NULL | Thành phần khóa |', '|---|---|---|---|'])
        for c in t['columns']:
            tags = [tag for kind,tag in [('p','PK'),('f','FK'),('u','UQ')]
                    if any(k['kind']==kind and c['name'] in (k['columns'] or []) for k in t['constraints'])]
            lines.append(f"| {c['name']} | {c['type']} | {'Có' if c['nullable'] else 'Không'} | {'/'.join(tags) or '-'} |")
        lines.extend(['', 'Ràng buộc khóa:'])
        for k in t['constraints']:
            if k['kind'] not in ('p','f','u'): continue
            target = ''
            if k['kind']=='f':
                target = ' → '+k['target']+'('+', '.join(k['target_columns'])+')'
                target += '; ON DELETE '+{'a':'NO ACTION','r':'RESTRICT','c':'CASCADE','n':'SET NULL','d':'SET DEFAULT'}[k['on_delete']]
            lines.append(f"- {k['name']}: {k['kind'].upper()} ({', '.join(k['columns'] or [])}){target}; validated={k['validated']}.")
        lines.extend(['', 'Index (không suy đoán cột/expression ngoài snapshot):'])
        lines.extend(f"- {x['name']}: method={x['method']}, unique={x['unique']}, valid={x['valid']}." for x in t['indexes'])
        lines.extend(['',f"RLS enabled: {t['rls']}. Policy catalog:"])
        lines.extend(f"- {x['name']}: command={x['command']}; roles={', '.join(x['roles'])}." for x in t['policies'])
        if not t['policies']: lines.append('- Không có policy trong snapshot; chưa đối chiếu grants hoặc quyền của owner/service role.')
    history = {x['version']:x['name'] for x in DATA['migrations']}
    main = get_main_paths()
    lines.extend(['', '## 12. Đối chiếu migration history', '',
                  f'Main có {len(main)} migration SQL. Hosted ghi nhận {len(history)} phiên bản. Bảng sau chỉ phản ánh history, không kết luận SQL tương đương chưa từng chạy.', '',
                  '| File trên main | Phiên bản có trong hosted history |', '|---|---|'])
    lines.extend('| '+p.rsplit('/',1)[-1]+' | '+('Có' if p.rsplit('/',1)[-1].split('_',1)[0] in history else 'Không ghi nhận')+' |' for p in main)
    lines.extend(['', 'Migration content policy 20261202060000 là file local chưa commit trong lần kiểm tra, không thuộc 26 file main và không ghi nhận trong hosted history.', '',
                  '## 13. Bộ file kèm theo', '',
                  '- CastraVision_ERD_2026-12-03.pdf: 9 sơ đồ vector đầy đủ các nhóm bảng.',
                  '- 01-meta-ads.svg: sơ đồ field và quan hệ Meta đầy đủ, phóng to không mất nét.',
                  '- all-relations.mmd: source Mermaid các FK của toàn bộ snapshot.',
                  '- hosted-schema-metadata.json: metadata dùng lập báo cáo; không chứa dòng nghiệp vụ hoặc credential.',
                  '- CastraVision_Database_Design_2026-12-03.md/PDF: data dictionary toàn bộ 47 bảng.', '',
                  '## 14. Trạng thái kiểm tra tài liệu', '',
                  'Snapshot đã kiểm tra coverage 47 bảng/432 cột/98 FK, 9 sơ đồ và PDF gốc không có trang trắng/text vượt trang. Lint/build frontend ở lượt xuất sơ đồ trước đều thành công, còn cảnh báo sẵn có; kết quả đó không phải kiểm thử chức năng Meta. Báo cáo này chỉ xuất tài liệu, không sửa backend, migration, credential hoặc dữ liệu hosted; không commit/push.', ''])
    text='\n'.join(lines)
    (OUT/(STEM+'.md')).write_text(text,encoding='utf-8')
    build_pdf(lines)
    files = [OUT/(STEM+'.md'),OUT/(STEM+'.pdf'),OUT/'hosted-schema-metadata.json',
             OUT/'all-relations.mmd',OUT/'validation.json',
             OUT/'CastraVision_ERD_2026-12-03.pdf',
             OUT/'CastraVision_Database_Design_2026-12-03.pdf',
             OUT/'CastraVision_Database_Design_2026-12-03.md',*sorted(OUT.glob('*.svg'))]
    with zipfile.ZipFile(OUT/(STEM+'.zip'),'w',zipfile.ZIP_DEFLATED) as z:
        for p in files: z.write(p,p.name)
    print(f'Exported handoff Markdown, PDF and ZIP ({len(files)} documents).')


def build_pdf(lines):
    for name,file in [('Handoff','arial.ttf'),('HandoffBold','arialbd.ttf')]:
        pdfmetrics.registerFont(TTFont(name,str(Path('C:/Windows/Fonts')/file)))
    styles = {
        'body':ParagraphStyle('body',fontName='Handoff',fontSize=9.5,leading=14,spaceAfter=6),
        'h1':ParagraphStyle('h1',fontName='HandoffBold',fontSize=17,leading=23,spaceAfter=12),
        'h2':ParagraphStyle('h2',fontName='HandoffBold',fontSize=12,leading=17,spaceBefore=12,spaceAfter=7,keepWithNext=True),
        'h3':ParagraphStyle('h3',fontName='HandoffBold',fontSize=10,leading=15,spaceBefore=8,spaceAfter=5,keepWithNext=True),
        'cell':ParagraphStyle('cell',fontName='Handoff',fontSize=8,leading=11),
    }
    def p(text,style='body'):
        return Paragraph(escape(text),styles[style])
    story=[]
    i=0
    while i<len(lines):
        line=lines[i]
        if line.startswith('|'):
            rows=[]
            while i<len(lines) and lines[i].startswith('|'):
                cells=[x.strip() for x in lines[i].strip('|').split('|')]
                if not all(set(x)<=set('-: ') for x in cells): rows.append([p(x,'cell') for x in cells])
                i+=1
            header=rows[0][0].text
            widths=([145,115,45,180] if header=='Cột' else
                    [75,100,165,145] if header=='Nhóm' else
                    [45,70,160,210] if header=='Mã' else
                    [320,165] if header.startswith('File trên') else
                    [210,275] if header.startswith('File và') else [145,50,290])
            table=Table(rows,colWidths=widths,repeatRows=1,hAlign='LEFT')
            table.setStyle(TableStyle([('GRID',(0,0),(-1,-1),.3,colors.lightgrey),('BACKGROUND',(0,0),(-1,0),colors.HexColor('#EAF0F6')),('VALIGN',(0,0),(-1,-1),'TOP'),('BOTTOMPADDING',(0,0),(-1,-1),5)]))
            story.extend([table,Spacer(1,8)])
            continue
        if line.startswith('# '):story.append(p(line[2:],'h1'))
        elif line.startswith('## '):story.append(p(line[3:],'h2'))
        elif line.startswith('### '):story.append(p(line[4:],'h3'))
        elif line:story.append(p(line))
        i+=1
    def footer(c,d):
        c.setFont('Handoff',8)
        c.drawString(55,25,'CastraVision | Báo cáo đối chiếu Meta Ads / Supabase | 03-12-2026')
        c.drawRightString(A4[0]-55,25,str(d.page))
    SimpleDocTemplate(str(OUT/(STEM+'.pdf')),pagesize=A4,leftMargin=55,rightMargin=55,
                      topMargin=45,bottomMargin=42).build(story,onFirstPage=footer,onLaterPages=footer)


if __name__=='__main__': build()
