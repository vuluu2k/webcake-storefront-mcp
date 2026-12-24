# Changelog

[English](./CHANGELOG.md) · **Tiếng Việt**

Mọi thay đổi đáng chú ý của dự án được ghi lại trong file này.
Định dạng dựa trên [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
và dự án tuân theo [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
## [2.29.0] - 2026-12-24

### Added
- Server `serve` từ xa giờ nhận URL https của một Client ID Metadata Document làm `client_id` OAuth, nên client kết nối được mà không cần gọi `/register`, miễn là tài liệu có khai báo một redirect URI được phép, với địa chỉ loopback khớp ở mọi cổng.
- Server `serve` từ xa giờ gửi header `Strict-Transport-Security` trên mọi phản hồi https.
- Kết quả của `search_tools` và đầu ra `help: true` của một nhóm tool giờ kèm các lệnh gọi mẫu trong `examples`, và lỗi sai tham số của nhóm tool hiển thị một lệnh mẫu.

### Changed
- Ví dụ trong `tools/list`, gồm cả ví dụ cho luồng clone trang và tạo site, giờ là các lệnh gọi sát thực tế thay cho các giá trị giữ chỗ sinh tự động.
- Mô tả tham số của các nhóm tool giờ mở đầu bằng kiểu dữ liệu cần truyền, ví dụ `integer:` hoặc `boolean:`, khi đó không phải chuỗi thường và các action thống nhất với nhau.

### Fixed
- `edit_http_function` giờ gọi được qua `cms_function`, trong đó tham số `action` riêng của nó có tên là `edit_action`, còn `invoke_tool` vẫn nhận `action`.
- `cms_function` giờ trả về lỗi liệt kê các action hợp lệ khi `action` bị thiếu hoặc không tồn tại, thay vì bị lỗi đột ngột.

## [2.28.0] - 2026-12-24

### Added
- Khi client không có hộp thoại xác nhận (MCP elicitation), tool cần duyệt trả về `approve_url` dẫn đến trang để bạn đồng ý hoặc từ chối, và một lần đồng ý chỉ áp dụng cho một lệnh gọi với đúng tham số trên đúng site, dùng một lần, trong vòng 10 phút.
- Bạn có thể tắt xác nhận bằng cách tự đặt `auto_apply` qua biến môi trường `WEBCAKE_CONFIRM_MODE` ở chế độ stdio, hoặc qua `?confirm_mode=` hay header `x-webcake-confirm-mode` trên server `serve` từ xa.

### Changed
- Ở chế độ `always_confirm` (mặc định), các thao tác ghi dữ liệu cửa hàng giờ chỉ chạy sau khi chính bạn đồng ý, và tham số `confirm` do AI truyền vào bị bỏ qua.
- `delete_page`, `delete_collection`, `delete_article`, `delete_global_source`, `delete_global_section`, `uninstall_app`, `publish_site`, các lệnh ghi qua `api_call`, `create_cms_file`, `update_cms_file`, `edit_http_function`, `update_http_function`, `run_function` và `restore_file_version` giờ cũng chờ bạn đồng ý ở chế độ `always_confirm`, còn việc dựng và sửa trang thì không.
- Giá trị `confirm_mode` do phiên bản cũ lưu lại giờ bị bỏ qua, nên nếu trước đây đã lưu `auto_apply` thì bạn cần đặt lại trong cấu hình MCP hoặc URL connector.

### Removed
- Bỏ tool `toggle_confirm_mode`, nên AI không còn đổi được chế độ xác nhận.

### Fixed
- Request API có đường dẫn chứa `..`, `?`, `#` hoặc dấu gạch chéo ngược giờ bị từ chối, nên một ID được cài cắm không còn chuyển được lệnh gọi tool sang route khác để vượt qua các lớp bảo vệ.

## [2.27.0] - 2026-12-23

### Changed
- Ở chế độ `always_confirm` (mặc định), `create_product`, `update_product`, `delete_product`, `set_product_published`, `create_product_category`, `update_product_category`, `delete_product_category`, `create_or_update_review`, `create_contact`, `upsert_customer_tag`, `assign_customer_tags`, `create_automation`, `update_automation`, `delete_automation`, `send_mail`, `create_appointment_calendar`, `update_appointment_calendar` và `create_course` giờ chỉ trả về bản xem trước cho đến khi được gọi lại với `confirm: true`, còn chế độ `auto_apply` thì thực hiện ngay.
- Chữ Terminal trong video cài đặt trên trang hướng dẫn tại `GET /` của server `serve` từ xa giờ to hơn, và dòng dài tự xuống dòng.

### Fixed
- Video cài đặt trên trang hướng dẫn giờ phóng to vừa đúng hộp thoại hoặc vùng đang thao tác ở mỗi bước, không còn cắt mất mép.

## [2.26.1] - 2026-12-22

### Changed
- Video cài đặt trên trang hướng dẫn tại `GET /` của server `serve` từ xa giờ hiển thị cửa sổ trình duyệt, ứng dụng và Terminal toàn màn hình, không còn lộ nền xung quanh.
- Đoạn quay Claude trong video cài đặt giờ chỉ làm mờ thông tin cá nhân, nên danh sách plugin và mục Webcake hiện rõ.

### Fixed
- Chữ trong video cài đặt trên trang hướng dẫn nét hơn và không còn bị nhòe, vì video giờ được render ở 1920×1080 với chất lượng cao hơn.
- Các chấm timeline trong danh sách "Có gì mới" trên trang hướng dẫn giờ nằm đúng giữa đường kẻ.

## [2.26.0] - 2026-12-21

### Added
- Trang hướng dẫn tại `GET /` của server `serve` từ xa có thêm mục "Cách hoạt động" với sơ đồ Bạn → AI → MCP → cửa hàng, nối bằng các đường có chấm sáng chạy, kèm năm bước ngắn.

### Changed
- Video cài đặt trên trang hướng dẫn giờ lấp đầy toàn bộ khung 1280×720 dưới thanh tiêu đề, đoạn quay Claude phủ kín thay vì bị thu nhỏ, và ô phụ đề dưới video rộng bằng video với chữ nằm giữa.

## [2.25.0] - 2026-12-21

### Changed
- Trang hướng dẫn tại `GET /` của server `serve` từ xa giờ dùng màu thương hiệu Webcake, kèm ảnh xem trước mới (`og.png`) cùng phần mở đầu và ảnh thumbnail mới cho video cài đặt.

## [2.24.0] - 2026-12-21

### Added
- Trang hướng dẫn tại `GET /` của server `serve` từ xa có lưới "tính năng hữu ích" với hình minh họa động cho từng tính năng, tên tool dạng chip và mục "Có gì mới" liệt kê các bản phát hành gần nhất kèm liên kết đến changelog.

### Changed
- Video cài đặt trên trang hướng dẫn mở đầu bằng chính trang hướng dẫn thật, hiển thị trước và sau khi bấm nút copy.

### Fixed
- Nút copy trên trang hướng dẫn không còn xuống dòng khi nhãn đổi thành "Đã copy".

## [2.23.0] - 2026-12-21

### Changed
- Trang hướng dẫn tại `GET /` của server `serve` từ xa ngắn gọn hơn, hiển thị hai cách kết nối (link hoặc npx) đồng bộ với các tab video, kèm bảng tính năng 2×2.

## [2.22.0] - 2026-12-21

### Changed
- Trang hướng dẫn tại `GET /` của server `serve` từ xa gọn và dễ nhìn hơn, đồng thời có hai video quay thật (kết nối bằng link và cài bằng npx) với giọng đọc ElevenLabs.

## [2.21.0] - 2026-12-21

### Changed
- Trang hướng dẫn chỉ cách kết nối bằng nút Kết nối (đăng nhập OAuth), không phải dán token, và có video hướng dẫn cài đặt kèm giọng đọc.

## [2.20.0] - 2026-12-21

### Changed
- `clone_page` gửi cho AI ảnh chụp từng section của trang gốc.

## [2.19.3] - 2026-12-18

### Changed
- Ví dụ sử dụng của mỗi tool nay nằm trong `inputSchema.examples` thay vì dòng `Example:` ở cuối mô tả, để client MCP và verifymcp đọc được như ví dụ thật và mô tả tool ngắn gọn hơn.

## [2.19.2] - 2026-12-17

### Changed
- Mô tả tool và gợi ý tham số của `api_find`, `api_get`, `api_call`, `search_images`, `upload_images`, `publish_site`, `validate_page`, `build_page`, `get_context`, `list_my_sites`, `create_site` và các tool lõi khác được rút gọn, tốn ít ngữ cảnh của agent hơn.
- Mọi tool gốc và tool gộp theo nhóm nay kết thúc mô tả bằng một dòng `Example:` minh hoạ lời gọi với các tham số bắt buộc.
- Mô tả tool gộp theo nhóm nay cắt tóm tắt từng action ở ranh giới câu hoặc từ (không còn bị cắt giữa chừng sau "e.g."), và các tham số dùng chung `dry_run`, `allow_shrink`, `native_gap` dùng một cách diễn đạt thống nhất.
- Các tool gốc không chỉ đọc nay khai báo `destructiveHint` tường minh, để client MCP thấy cùng gợi ý an toàn như trước mà không phụ thuộc vào mặc định của đặc tả.

## [2.19.1] - 2026-12-10

### Added
- Thêm tool `audit_page`: kiểm tra bố cục hỏng trên bất kỳ trang nào (không chỉ bản clone) ở 1440/768/390 px — trang cuộn ngang (overflow_x), phần tử bị cắt tại mép màn hình (off_screen), chữ bị khung cắt hoặc rút ngắn bằng "…" (text_clipped / text_ellipsis), chữ đè lên nhau (text_overlap), ảnh hỏng hoặc bị kéo méo (image_broken / image_distorted), section rỗng cao (empty_section), và trên điện thoại, chữ dưới 12px (small_text) và vùng bấm dưới 32px (tap_target) — trả về điểm 0-100 theo từng bề rộng kèm gợi ý nhất quán thiết kế (cỡ chữ, màu chữ, lề section, dòng quá dài).
- `review_clone` nay so thêm màu nền phía sau mỗi khối chữ và các ảnh lớn của mỗi section giữa trang gốc và bản clone, và báo lỗi bố cục chỉ có ở bản clone (cùng các loại lỗi của `audit_page`), trừ tối đa 15 điểm cho lỗi mà trang gốc không có; điểm số nay chỉ tính trên phần đo được (trang giống hệt vẫn đạt 100).

### Fixed
- `clone_page` nay chờ trang ổn định (chiều cao và chữ không đổi trong 1 giây) sau mỗi lượt cuộn, và cuộn lại nếu trang còn đang đổi, nên dải nạp chậm không còn bị chụp khi còn là khung trống.
- `clone_page` nay cuộn tới đúng đáy thật của trang và chờ trang dài thêm, nên chân trang nạp lười không còn bị mất.
- `clone_page` nay đo ảnh nền của banner theo khung của chính banner đó ở tablet/phone khi hộp đo của ảnh không đo được ở đó (ví dụ nằm trong slider bị dựng lại), thay vì giữ chiều cao desktop và đặt sai chỗ chữ caption.
- `clone_page` nay tách một dải chỉ hiện trên tablet/phone (ví dụ chân trang dạng accordion chỉ dành cho điện thoại) thành section riêng, ẩn ở desktop và đặt giữa các section khác theo vị trí đo được ở điện thoại, thay vì làm mất nó.
- `clone_page` nay biến một nhóm cột xếp chồng ở desktop nhưng đo được là một hàng ở breakpoint hẹp hơn (ví dụ danh sách bộ sưu tập thành dải tab) thành hàng ở breakpoint đó, thay vì luôn giữ nó là cột.
- `clone_page` nay đặt kích thước và căn chỉnh hàng nút/tab hẹp hơn hàng chứa nó ở tablet/phone theo đúng bề rộng và vị trí đo được, thay vì để nó giãn lấp đầy hàng hoặc dồn về mép trái.
- `clone_page` nay gán cho section chỉ hiện trên điện thoại màu nền (hoặc gradient) của dải bên cạnh nó trong cùng wrapper, thay vì để nó không có nền và chữ trắng trên nền trắng.
- `clone_page` nay chia khoảng rowGap quanh một hàng lưới trống do cột bị ẩn để lại cho các cột còn hiện ở bề rộng đó (bằng 0 khi chỉ còn một cột), thay vì luôn giữ khoảng cách gốc desktop.

## [2.19.0] - 2026-12-10

### Added
- Thêm tool `review_clone`: đo trang gốc và bản clone đã dựng theo cùng một cách ở 1440 / 768 / 390 px (chữ tìm thấy, mép trái, bề rộng, kiểu chữ — cỡ/độ đậm/màu, thứ tự trên-xuống-dưới, chiều cao mỗi section của bản clone so với đoạn tương ứng của trang gốc, chiều cao trang), trả về điểm 0-100 theo từng breakpoint và điểm tổng, kèm danh sách việc cần sửa xếp theo mức độ nặng nhất trước, gắn `element_id` của bản clone để sửa trực tiếp bằng `update_page_element` / `update_page_elements`.

## [2.18.0] - 2026-12-10

### Added
- `clone_page` nay trả về `slug` và `is_home` cho trang vừa chụp, và khi đặt `skip_chrome`, trả thêm ref `chrome` chứa các section header/nav/footer của trang gốc (ảnh đã được rehost) để dựng header/footer chung cho site đã clone.
- Trường `section` của `create_global_section` nay nhận trực tiếp ref chrome từ `clone_page` (dạng `"cache:<id>"`), không chỉ node dựng bằng `new_section`.
- `create_product_category` nay nhận thêm `slug` tùy chọn, để danh mục khi clone giữ đúng handle của bộ sưu tập ở site nguồn (`/categories/<slug>`).

### Changed
- Việc viết lại link của `clone_page` nay trỏ link tới một trang khác của chính site nguồn về đúng slug của trang đó trên bản clone (tính từ path của trang gốc), thay vì chỉ bỏ tiền tố `/pages/`, nên link ở header, footer và menu trỏ tới một trang đã clone sẽ mở đúng trang đó khi trang đó đã tồn tại trên bản clone.

### Fixed
- Nâng phụ thuộc `css-what` lên `^8.1.0` (qua `package.json` override) để vá ba lỗ hổng Dependabot đã gắn cờ, và nâng phiên bản Node.js tối thiểu được hỗ trợ lên 20.19.

## [2.17.7] - 2026-12-10

### Fixed
- `clone_page` nay biến một icon được vẽ bằng ảnh nền trên pseudo-element `::before`/`::after` (ví dụ icon cửa hàng, tài khoản, giỏ hàng nằm trên nhãn chữ của nó) thành một ảnh riêng, đặt đúng vị trí pseudo-element đó, thay vì bỏ mất nó.
- Việc gộp icon kính lúp của `clone_page` nay cũng nhận diện kính lúp được vẽ bằng một hộp trơn có ảnh nền CSS, không chỉ riêng node `icon`/`image`, và gộp nó vào đúng thiết lập icon của phần tử `input-search`.
- `clone_page` nay đặt kích thước hàng đệm trên/dưới của section và khoảng cách giữa các khối xếp chồng trong section, ở từng breakpoint, theo đúng số đo thực tế của trang gốc tại đó, thay vì luôn co khoảng cách desktop về ¾ trên tablet và ½ trên điện thoại.
- Việc nhận diện hàng vuốt ngang của `clone_page` nay cũng kích hoạt khi chính hàng đó rộng hơn màn hình ở một breakpoint, không chỉ khi có từ ba phần tử con trở lên chạy tràn qua mép hàng.

## [2.17.6] - 2026-12-10

### Fixed
- `clone_page` nay nhận diện một `<div class="btn">` có nền chỉ chứa nhãn chữ của nó (một nút được site tự nối hành vi bằng script) là nút, không chỉ riêng thẻ `<a>` và `<button>`.
- `clone_page` nay coi chữ trang trí chỉ có viền mờ, không tô (viền ở mức vài phần trăm opacity) là vô hình và bỏ qua nó, thay vì chụp lại hộp đo của nó — thường là một hộp xoay cao tới hàng nghìn pixel — khiến nội dung thật (ví dụ cột khuyến mãi) bị đẩy xuống dòng khác.
- Việc tách section của `clone_page` nay bỏ qua mọi phần tử nằm bên trong một lớp fixed (ví dụ thẻ cookie lồng trong một wrapper fixed cao 0px), không chỉ riêng phần tử tự mang `position: fixed`, khi xét việc xếp chồng để chia section; đồng thời nay giữ một dải ngắn bao quanh một mẩu hẹp có màu (ví dụ nút nằm dưới một khối) đúng là một dải, thay vì làm phẳng nó thành một section có nền trải kín hết mép.
- `clone_page` nay chỉ co nhỏ bề rộng của nút/tab theo kích thước đo được ở một breakpoint khi trang gốc thực sự thu hẹp nó lại, giữ nguyên dạng co giãn tự do cho nút mà trang gốc kéo giãn hết chiều rộng trên điện thoại, thay vì ép nó về một bề rộng pixel cố định.
- Việc trích xuất danh sách sản phẩm của `clone_page` nay không còn lấy nhãn chữ phủ trên ảnh sản phẩm (ví dụ "NEW", dải voucher) làm tên sản phẩm.
- `clone_page` nay căn chữ ôm nội dung trong một hàng theo đúng phía của nó (trái hoặc phải, khớp `text-align` của trang gốc) khi hàng đó xuống dòng ở breakpoint hẹp hơn, thay vì luôn căn giữa.
- Việc nhận diện hàng vuốt ngang của `clone_page` nay đọc đúng hộp đo của chính từng phần tử con (trước đây bị bỏ lỡ khi wrapper của nó bị gộp lúc chụp), và kích hoạt khi một dải ô nhỏ hoặc dải tab chạy tràn ra ngoài mép màn hình, không chỉ tràn qua mép phải của hàng; đồng thời nay cũng áp dụng cho slider có đủ số thẻ lấp đầy khung nhìn, thay vì luôn bỏ qua mọi slider và mọi hàng ô nhỏ.
- `clone_page` nay ghi lại, theo từng breakpoint, bề rộng các cột đo được tại nơi trang gốc vẫn giữ mọi ô của hàng trên một dòng (`colWidthsBp` trong `runtime.config`), để tiêu đề đứng cạnh link "Xem tất cả" không còn bị gãy thành ba dòng do cột link chiếm hết khoảng trống rảnh của layout desktop.

## [2.17.5] - 2026-12-09

### Fixed
- `clone_page` nay giữ một marquee hoặc hiệu ứng trượt CSS chạy vô hạn tại đúng thời điểm chuyển động của nó đi qua điểm chính giữa (có tính cả delay riêng của animation) trước khi đo trang, thay vì chụp nó giữa lúc đang chạy bị lệch ngang và tràn ra ngoài mép trang.
- `clone_page` nay đọc các rule CSS `:hover` của trang gốc (màu chữ, nền, màu viền, scale, nhấc lên) và tái tạo lại bằng các sự kiện hover gốc của builder (`change_text_color`, `change_background`, `change_border_color`, `scale`, `transform_y`) trên các phần tử `text`, `button`, `image` được clone, tôn trọng độ ưu tiên của selector (bao gồm cả class Tailwind escape như `.hover\:bg-x`) và bỏ qua các rule khớp hơn 1.000 phần tử hoặc áp cho container — những rule như vậy sẽ tạo stacking context mới và chôn mất dropdown.
- `clone_page` nay giữ màu và gạch chân gốc (inline) của một link khi nó phủ cả một dòng chữ, để hiệu ứng hover trên phần tử bao quanh vẫn chạm tới được, và gán màu/gạch chân inline riêng cho một link nằm giữa câu thay vì để trạng thái hover của cả câu áp lên nó.
- `clone_page` nay đo hình dạng chữ của từng font trên trang (độ rộng ký tự ở trọng số thường và đậm, x-height), và khi font của trang gốc không phải font mà trình render của storefront nạp được, sẽ gán font Google Fonts gần giống nhất thay vì luôn dùng font theme của site.
- Việc nhận diện slide và carousel của `clone_page` nay so khớp theo hộp đo được của từng phần tử con thay vì theo nội dung chữ, nên một marquee hoặc thanh chữ chạy (ticker) giờ giữ đúng hộp chứa dải đang di chuyển làm slide hiển thị duy nhất.
- `clone_page` nay giữ từ ba phần tử kiểu header trở lên, cách nhau bởi khoảng trống rộng (ví dụ logo, menu, icon), mỗi phần tử ở đúng tỉ lệ đo được của nó trên chiều rộng hàng, thay vì gộp hết thành các cột co theo nội dung.
- `clone_page` nay biến một hàng thẻ bị xếp tràn qua mép phải trên tablet hoặc điện thoại thành một dòng cuộn ngang duy nhất, mỗi thẻ giữ đúng kích thước đã đo, thay vì xếp các thẻ thành nhiều dòng, mỗi dòng một thẻ.
- `clone_page` nay đặt hàng chỉ còn một cột ở một breakpoint thành cột `fr` thay vì `max-content`, nên carousel hoặc một hộp rộng theo phần trăm không còn giãn to theo toàn bộ nội dung khiến trang bị đẩy ngang; riêng hàng hug mà cột còn lại duy nhất là chữ vẫn giữ cột co theo nội dung để chữ không bị kéo giãn hết chiều rộng hàng.

## [2.17.4] - 2026-12-09

### Fixed
- `clone_page` nay chạy tràn viền qua cột lề của section đối với phần tử phủ cả bề ngang trang gốc (banner, thanh header, 2 ảnh cạnh nhau) thay vì gói gọn trong cột nội dung giữa trang, và chuyển lề trong của phần tử đó (ví dụ logo cách mép 48px) thành padding của hộp/hàng bên trong, theo từng breakpoint.
- `clone_page` nay chuyển khoảng trống giữa hai section trong trang gốc thành spacer của section trơn nằm cạnh section có nền — với lượng riêng cho từng phía trên/dưới — thay vì ép dùng chung một khoảng padding trên/dưới khiến thẻ có nền nuốt luôn khoảng trắng xung quanh; thẻ có nền hẹp hơn trang giờ được clone thành một section trơn full width chứa một hộp mang nền, bo góc và padding của thẻ đó.
- Hàng đệm (spacer row) của section trong `clone_page` nay co còn ¾ chiều cao trên tablet và ½ trên điện thoại thay vì giữ nguyên kích thước desktop; chiều cao hàng đo riêng ở một breakpoint nay kế thừa từ breakpoint rộng hơn kề đó thay vì luôn quay về giá trị gốc desktop.
- `clone_page` nay làm phẳng hàng [[tiêu đề, tab], "Xem tất cả"] thành một hàng (tiêu đề, tab, link) trước khi dựng layout, để trên điện thoại tiêu đề chiếm một dòng riêng còn tab và link dùng chung dòng dưới, thay vì bị chia đều thành các cột lệch nhau.
- Việc nhận diện slide của `clone_page` nay chỉ loại một phần tử cỡ một slide khi tâm của nó nằm ngoài khung clip, nên track carousel rộng nhiều slide (Owl/Slick) không còn bị loại nhầm thành một slide khổng lồ, và một mảnh trang trí lẻ loi thò ra mép không còn biến cả hàng thường thành carousel.
- `clone_page` nay nhận ra padding-bottom dùng để giữ tỉ lệ khung ảnh và chuyển nó thành `style.aspectRatio` gốc, thay vì clone thành giá trị padding cứng (ví dụ 715px).
- `clone_page` nay giữ bố cục bento (một ô cao đứng cạnh hai ô chồng nhau) đúng dạng ảnh ghép của nó, thay vì biến thành danh sách `grid-category`, và không còn gộp một cột gồm hai ô ảnh chồng nhau thành một card danh sách duy nhất.
- `clone_page` nay mang theo tỉ lệ khung đo được của mỗi ảnh, và với ảnh kích thước cố định nhỏ như logo/huy hiệu, mang theo kích thước đo được trên tablet/điện thoại, theo từng breakpoint, thay vì để ảnh kéo giãn theo tỉ lệ file gốc hoặc giữ kích thước desktop trên màn hình hẹp.
- `clone_page` nay biến một dải ô nhỏ không thể vừa màn hình điện thoại thành một hàng cuộn ngang được (`specials.custom_css`) thay vì xếp thành 3 hàng trở lên.
- `clone_page` nay gán đúng font chữ của trang gốc cho chữ được clone khi đó là một Google Font mà trình render của storefront nạp được, thay vì luôn dùng font theme của site khiến nhãn chữ xuống dòng khác với bản gốc.

## [2.17.3] - 2026-12-09

### Fixed
- `clone_page` nay chỉ giữ chiều cao đo được trên desktop của một hàng cho các breakpoint tablet và điện thoại khi lượt đo responsive ở đúng breakpoint đó cũng cho ra cùng chiều cao; ở breakpoint nào trang gốc thực sự bố cục thấp hơn hoặc cao hơn, hàng sẽ co giãn theo nội dung thay vì bị ép dùng chung một chiều cao.

## [2.17.2] - 2026-12-09

### Fixed
- `clone_page` nay đặt một ảnh và những gì được vẽ chồng lên nó (chữ caption trên banner, lớp phủ hero, badge trên card) vào chung một ô lưới, xếp từng lớp lên trên bằng constraint + margin thay vì làm phẳng phần chồng lên thành sai thứ tự xếp lớp.
- `clone_page` nay giữ chiều cao đo được của hàng và vị trí căn dọc đo được của từng phần tử con (căn giữa hoặc căn đáy) thay vì ép mọi hàng về chiều cao mặc định 50px của builder.
- `clone_page` nay chuyển một khoảng trống lớn kiểu space-between thành cột `fr` cộng với `columnGap` thật, thay vì xuất ra một `columnGap` khổng lồ.
- `clone_page` nay clone một nhãn đứng cạnh mũi tên/icon của chính nó (ví dụ "Xem tất cả ↗") thành một hàng duy nhất thay vì hai cột chồng lên nhau.
- `clone_page` nay gộp một lưới gồm các hàng lặp lại (lưới icon, dải logo, lưới link) thành một container hàng tự xuống dòng, thay vì một chuỗi container hàng riêng lẻ.
- `clone_page` nay giữ các ô nhỏ (vòng story, logo, mẫu màu) ở đúng kích thước pixel đã đo và tự xuống dòng vừa màn hình trên điện thoại, thay vì kéo giãn mỗi dòng một ô.
- `clone_page` nay gộp icon kính lúp vẽ chồng lên ô tìm kiếm vào đúng các thiết lập icon của phần tử `input-search`, thay vì clone nó thành một ảnh nổi riêng.
- `clone_page` nay clone một header dính ở đầu trang gốc bằng cách đặt `runtime.config.position` thành `sticky` (`stickyPosition: "autotop"`) ngay trên section đó, thay vì tạo ra một section bình thường, không sticky.
- `clone_page` nay giữ chữ bị cắt dòng (`-webkit-line-clamp`) bằng thuộc tính gốc `style.lineClamp`, và dùng `specials.custom_css` cho chữ tô gradient cùng ảnh crop lệch tâm (`object-position`) — hai trường hợp trước đây bị bỏ qua.
- Khi lưu trang/section mà một phần tử `text`, `button`, `image` hoặc container thiếu object `specials`, editor không còn làm trắng mọi chữ khác trong section đó nữa; `repairSource` nay tự điền `specials` còn thiếu bằng `{}`.

## [2.17.1] - 2026-12-05

### Fixed
- Cookie đăng nhập đang chờ của OAuth connector từ xa (do `/authorize` set khi redirect sang trang consent) nay sống 30 phút thay vì 10 phút, nên việc đăng nhập PancakeID và chọn workspace không còn làm cookie hết hạn trước khi `/oauth/callback` chạy tới.
- `/oauth/callback` nay redirect về `redirect_uri` của app AI kèm `error=invalid_request` (và `state` gốc, không có `code`) khi cookie đăng nhập đang chờ bị thiếu nhưng lượt `/authorize` đang chờ vẫn chưa hết hạn, thay vì hiện trang cụt "This connection was not started in this browser".

## [2.17.0] - 2026-12-04

### Added
- Luồng OAuth connector từ xa (`/register`, `/authorize`) nay cũng nhận `redirect_uri` trên `oauth-redirect.googleusercontent.com` (proxy redirect OAuth của Google) và trên `pancake.vn` cùng mọi subdomain của nó.

## [2.16.0] - 2026-12-04

### Added
- Luồng OAuth connector từ xa (`/register`, `/authorize`) nay cũng nhận host `redirect_uri` của Gemini, Le Chat (Mistral), Perplexity, Microsoft Copilot Studio/Power Platform, Postman, Vertex AI Agent Builder, Microsoft Teams, Manus, Dify Cloud, n8n Cloud, Zapier, Make, Smithery, Raycast và Poe, cùng với deep link app gốc khớp chính xác cho Cursor và TP Solar Connect.

### Fixed
- Lệnh `install` nay phát hiện, cấu hình và gỡ config MCP của Antigravity ở cả hai đường dẫn `~/.gemini/config/mcp_config.json` và `~/.gemini/antigravity/mcp_config.json` thay vì chỉ đường dẫn thứ hai, nên người dùng ở cả hai layout Antigravity đều được đăng ký `webcake-storefront-mcp`.

## [2.15.5] - 2026-12-02

### Fixed
- Endpoint `/mcp` của server từ xa nay chỉ trả về "Internal error." chung cho client khi gặp lỗi request không được xử lý, thay vì trả thẳng nội dung lỗi gốc; chi tiết lỗi được ghi log ở server.
- `set_image_alts` nay từ chối một `alt_path` đi qua `__proto__`, `constructor` hoặc `prototype` thay vì ghi đè vào đó, bịt đường prototype pollution trong tiến trình server dùng chung.
- Bước kích hoạt app bằng AppleScript của lệnh `login` (CLI) nay escape cả dấu backslash trong tên app, không chỉ dấu ngoặc kép, khi dựng lệnh `osascript`.
- Danh sách `WEBCAKE_OAUTH_REDIRECT_HOSTS` mặc định của bản deploy hosted nay gồm cả `design.toolvn.io.vn` và `bot.toolvn.io.vn`, nên Webcake Design và Webcake Bot không còn bị `/register` trả về `invalid_redirect_uri`.

## [2.15.4] - 2026-12-01

### Fixed
- Trang consent OAuth nay không còn tin vào tham số `client_host`/`client_name` trên URL của chính nó (ai cũng có thể sửa để trang hiện sai app đang xin quyền); trang nay gọi endpoint mới `GET /oauth/client-info?state=…` để tra lượt `/authorize` đang chờ ngay trên server theo `state`, trả về đúng host và tên của client thật mà không tiêu state đó.

## [2.15.3] - 2026-12-01

### Fixed
- Code OAuth, access token và refresh token nay chỉ được lưu và tra theo giá trị hash SHA-256, nên một bản dump database hay danh sách key Redis bị lộ không còn dùng lại được làm Bearer credential; `jwt`/`wsid` WebCake đứng sau chúng trong các row Postgres và value cache Redis nay được mã hoá AES-256-GCM dưới biến môi trường mới `WEBCAKE_TOKEN_KEY`, `revokeJwt` nay khớp theo cột `jwt_hash` riêng, và một lượt migration chạy một lần lúc khởi động sẽ mã hoá các row plaintext cũ ngay tại chỗ mà không bắt người dùng phải Connect lại; không đặt `WEBCAKE_TOKEN_KEY` thì token vẫn lưu plaintext kèm cảnh báo lúc khởi động, còn đặt sai định dạng thì `serve` sẽ dừng ngay khi khởi động.
- Lượt capture bằng Chrome cục bộ của `clone_page` nay khởi chạy với sandbox của Chrome được bật thay vì để Playwright tự thêm `--no-sandbox` theo mặc định, bịt đường thoát từ một trang nguồn độc hại; `CHROMIUM_NO_SANDBOX=1` là lối thoát có ghi log cho những host không khởi động được sandbox.

## [2.15.2] - 2026-12-01

### Fixed
- `ingest_url`, `upload_images`, `read_image`/`read_images`, `clone_page`, và lượt kiểm trang live của `publish_site` nay từ chối một URL phân giải ra địa chỉ loopback, private, link-local, CGNAT, 0.0.0.0/8, unique-local hoặc multicast, kể cả địa chỉ IPv4 nhúng trong một địa chỉ IPv6, kiểm lại ở từng bước redirect (tối đa 5 bước); việc chặn này chỉ áp dụng cho một instance `serve` chạy hosted (không áp dụng khi `WEBCAKE_ENV=local`), nên stdio vẫn dùng được URL localhost như trước.
- Lượt capture bằng trình duyệt của `clone_page` (`serve`) nay cũng chặn popup, kết nối WebSocket và service worker chạm tới địa chỉ nội bộ theo cách tương tự, và chạy Chrome với chế độ chống lộ IP qua WebRTC, bịt thêm đường SSRF ngoài lượt fetch trang chính.
- `read_cached_result` và `list_cached_results` nay chỉ trả về các entry cache do chính phiên của người gọi tạo ra, và id cache (`cache-<uuid>` / `clone-<uuid>`) nay là ngẫu nhiên thay vì tăng dần, nên một phiên không còn đọc được kết quả `clone_page` đã cache hoặc kết quả cache khác của một phiên khác.
- Cache 30 giây đứng sau `list_global_sources`/`get_global_source` và các lượt tra global-sections nay được gắn theo cả phiên và site, nên một request gửi ngay sau khi một phiên khác vừa switch_site không còn nhận nhầm global sections/sources của site người khác.
- `start_page_draft`, `add_draft_section`, `get_page_draft`, `list_page_drafts`, `commit_page_draft` và `clear_page_draft` nay kiểm draft có thuộc đúng site hiện tại của phiên trước khi dùng, báo lỗi rõ "belongs to another site — switch_site back to it" thay cho lỗi draft-expired chung, và xác nhận lại quyền truy cập site đó của phiên thay vì tin vào site id do caller khai báo.
- Luồng đăng nhập OAuth từ xa nay cũng nhận được token/session id của WebCake qua `#fragment` của URL (chuyển tiếp bằng một POST cùng origin) thay vì chỉ qua query string, nên chúng không còn xuất hiện trong access log của server hay header `Referer` của request kế tiếp; trang consent nay cũng hiện tên/host của client đang kết nối, và lượt refresh token nay kiểm token được cấp đúng cho `client_id` đang yêu cầu.
- Cookie đăng nhập đang chờ của `/authorize` nay được `/oauth/callback` yêu cầu ngay cả khi request không mang `state`, bịt lỗ hổng gắn đăng nhập cho một link callback bị tước mất `state`.
- Luồng callback loopback của lệnh `login` (CLI) nay từ chối cả request không có `state`, không chỉ request có `state` sai.
- File config cục bộ tại `~/.webcake-storefront-mcp/` nay được tạo với quyền chỉ chủ máy đọc được (thư mục `0700`, file `0600`) thay vì theo umask mặc định.
- Server từ xa nay từ chối body của `/mcp` vượt 20 MB và body của OAuth vượt 64 KB bằng mã `413` thay vì đọc hết vào bộ nhớ không giới hạn.
- Server từ xa nay đóng một phiên đã rảnh quá 30 phút và giới hạn số phiên đang sống ở mức 1000 phiên tổng cộng / 20 phiên mỗi credential, đóng phiên rảnh lâu nhất trước, nên một client không còn chiếm hết chỗ của những phiên khác.
- Một phiên MCP từ xa đang mở nay không còn nhận token gia hạn của một account WebCake khác; phiên sẽ trả về `404` để caller tự initialize lại, thay vì tiếp tục chạy dưới site/draft của account khác.
- Một token bị backend từ chối lúc `initialize` nay nhận `401` và không mở phiên nào, nên một JWT giả không còn lấp được bảng phiên hay đẩy một phiên thật ra ngoài; timeout hoặc `5xx` của backend vẫn cho request đi qua như trước.
- Access log nginx của bản deploy hosted nay không còn ghi query string, nên JWT gửi qua `/mcp?token=…` hay `/oauth/callback?token=…` không còn bị lưu lại trên đĩa.

## [2.15.1] - 2026-12-01

### Changed
- Luồng OAuth connector từ xa (`/register`, `/authorize`) nay chỉ nhận `redirect_uri` là callback của một MCP client đã biết (claude.ai, claude.com, chatgpt.com, platform.openai.com, vscode.dev, insiders.vscode.dev) hoặc một URI loopback, bịt đường open-redirect từng cho phép đăng ký một callback tuỳ ý; có thể thêm host khác qua `WEBCAKE_OAUTH_REDIRECT_HOSTS`.
- `/authorize` nay đặt một cookie ngắn hạn gắn với lượt đăng nhập đang chờ, và `/oauth/callback` yêu cầu đúng cookie đó, nên một link callback mang `state` của người khác không còn gắn được lượt đăng nhập WebCake của nạn nhân vào client của kẻ tấn công; cookie dùng tiền tố `__Host-` khi chạy qua https.
- Server từ xa không còn nhận API host do caller tự chọn: `x-webcake-api-url` / `?api_url=` bị bỏ khỏi `/mcp`, và tham số `api_url` của tool `update_auth` nay phải khớp một trong các endpoint có sẵn ở `ENVIRONMENTS` thay vì nhận URL bất kỳ.
- `x-webcake-env: local` (và `?env=local`) nay bị bỏ qua trừ khi chính tiến trình server đang chạy với `WEBCAKE_ENV=local`, nên một client từ xa không còn chuyển hướng được các lệnh gọi backend của server về localhost.
- Header `x-webcake-jwt` rỗng nay bị coi như thiếu hẳn, nên một request gửi token trống sẽ đi đúng luồng Connect/401 thay vì được chuyển tiếp mà không có credential.
- Nâng dependency `zod` từ 3 lên 4 (vá GHSA-mrhx-c7xc-m3w5) và chuyển việc sinh JSON Schema cho `search_tools`, `invoke_tool`, và action `help` của mọi family tool sang `z.toJSONSchema` có sẵn của zod 4, bỏ dependency `zod-to-json-schema`; hình dạng input/output của các tool không đổi.
- Nâng phiên bản Node.js tối thiểu lên 20.9 và nâng dependency `sharp` đi kèm lên 0.35.6.

### Internal
- Thêm `SECURITY.md` mô tả cách báo cáo lỗ hổng qua kênh riêng tư, và workflow GitHub Actions chạy hằng tuần/trên PR gồm `npm audit` (mức high, dependency runtime) và quét secret bằng TruffleHog.

## [2.15.0] - 2026-11-30

### Changed
- feat(clone): link về site nguồn mở route của cửa hàng; sửa auto-release bị chặn (#25)
- feat(clone): ô danh mục → grid-category, thẻ bài viết → post-list, sản phẩm nhận cả theo link; thẻ có link giữ click (#24)
- fix(clone): thẻ lẻ hàng cuối vào cùng grid-product, nút mua thành nút giỏ hàng, nhận thêm kiểu giá (#23)
- feat(clone): danh sách sản phẩm thành grid-product / slider-product, không còn container chép thẻ (#22)

## [2.14.2] - 2026-11-28

### Fixed
- `build_page` nay dựng CSS của trang mới ngay sau khi tạo, nên `preview_page` đầu tiên hiện đúng bố cục thay vì mọi hàng bị xếp dồn vào một cột; nếu dựng CSS thất bại thì việc tạo trang vẫn không bị lỗi, chỉ báo lại dưới dạng warning.

## [2.14.1] - 2026-11-28

### Fixed
- `clone_page` không còn thu nhỏ các thẻ của carousel thành những sợi mảnh trên tablet/phone khi lượt đo ở breakpoint hẹp báo số thẻ hiện cùng lúc nhiều hơn hẳn breakpoint rộng hơn (mọi thẻ bị ép vào trong khung nhìn, hoặc lượt đo trỏ nhầm sang một element khác); giá trị đo được như vậy nay bị bỏ, dùng lại giá trị đoán thông thường cho tablet/phone, và chỉ giữ giá trị đo được khi nó không lệch quá 25% so với số đo của breakpoint rộng hơn kế tiếp.

## [2.14.0] - 2026-11-28

### Added
- `clone_page` nay chạy một lượt đo ở chiều rộng hẹp hơn cho từng breakpoint (1100/768/390) và biến nó thành bố cục mobile thật thay vì đoán: phần tử bị trang gốc ẩn ở màn hẹp nhận `config.isHidden`, phần tử chỉ trang gốc hiện ở đó (menu burger, banner mobile, footer mobile) được bắt và đặt đúng vị trí điện thoại hiển thị, cỡ chữ đo được và chiều cao đo được của ảnh full-width được lưu theo từng breakpoint, còn ảnh art-directed (đổi khung hình, không chỉ đổi độ phân giải) được lưu thành `config.src` theo từng breakpoint.
- `clone_page` nay giữ một dòng các món nhỏ (mẫu màu, dấu chấm) ở dạng hàng ngang thay vì xếp chồng ở các breakpoint hẹp hơn, giữ đúng chiều rộng pixel của badge/pill, và không bao giờ xuống dòng với nhãn ngắn (16 ký tự hoặc ít hơn).
- `get_clone_script` nay trả thêm `probe_script` và `probe_widths` để một trình duyệt ngoài (chrome-devtools, claude-in-chrome, playwright) có thể chạy cùng lượt đo theo từng breakpoint và gửi kết quả về dưới dạng `snapshot.probes`, đạt độ chính xác ngang với lượt capture của chính `clone_page`; một snapshot không có probes vẫn clone được, với bố cục tablet/phone chỉ là đoán.

### Changed
- Khi một hàng được capture mất một ô ở một breakpoint (vì ô đó bị ẩn tại đó), các ô còn lại nay dịch vào đúng vị trí đó theo thứ tự thay vì để trống một ô lưới.

## [2.13.0] - 2026-11-28

### Added
- `clone_page` nay biến một slider nhiều thẻ thành element `carousel` gốc của storefront, giữ hết mọi thẻ và đo số thẻ hiện cùng lúc theo từng breakpoint từ trang gốc (`relSlideWidth` tại 1100/768/390) thay vì xếp mọi thẻ vào lưới khiến trang dài ra khoảng 1,7 lần.
- `clone_page` nay đo lề nội dung của từng section tại 1100/768/390 để một con lấp cột giữ đúng tỉ lệ bề rộng của trang gốc và căn giữa ở breakpoint tablet/laptop, thay vì dính mép 5-10px của lưới section.
- Lượt tải ảnh lên CDN (`rehost_images`) của `clone_page` nay thử lại có backoff khi thất bại, bỏ query string gây lỗi 4xx trước khi thử lại, và gửi header `User-Agent`/`Accept`/`Referer` như trình duyệt, bao quát mọi nơi ảnh có thể xuất hiện (`src`, `url(...)` có/không ngoặc kép trong các lớp `runtime`/breakpoint/`style`, slide của carousel, SVG data URI); ảnh vẫn thất bại thì bị bỏ khỏi trang và báo kèm lỗi cùng id của element chứa nó để `build_page` có thể tiếp tục ngay.

### Fixed
- `clone_page` nay đọc trọn `url(...)` của ảnh nền có tên file chứa dấu ngoặc (ví dụ `"_(1).jpg"`) thay vì bị cắt ở dấu `(` đầu tiên, điều trước đây gây lỗi 404 khi rehost.
- `clone_page` không còn bắt skeleton hoặc lớp tint phủ dưới ảnh làm placeholder, nên ảnh tròn được clone không còn bị phủ xám.
- `clone_page` nay đo chữ được clone theo chính nội dung chữ thay vì theo hộp chứa, nên chữ tràn khỏi một hộp thấp giữ đúng chiều cao thật thay vì bị cắt, và các stack dạng banner giữ khoảng inset trên/dưới thay vì để chú thích cắt mất tiêu đề.
- `clone_page` nay giữ các icon từ 48px trở xuống đúng kích thước pixel (ví dụ icon tài khoản không còn phình to) và giữ viền, bo góc, nền, padding của ô tìm kiếm.
- `clone_page` không còn biến `<button role="radio">` hoặc `<button role="checkbox">` có thuộc tính `value` thành một element `button` gắn nhãn bằng giá trị đó; nó nay được clone thành ô tròn có viền đúng như trang gốc hiển thị.
- `clone_page` không còn kéo dãn một ô màu hoặc chấm nhỏ trống thành một thanh ngang hết chiều rộng, mà giữ đúng kích thước và vị trí pixel của nó.
- `clone_page` không còn nhận nhầm một `<header>` nằm sâu hơn trong trang (ví dụ trong một khối sản phẩm) là header của site, điều trước đây khiến ảnh, màu, và nội dung kích thước của khối đó bị bỏ mất.

## [2.12.0] - 2026-11-28

### Added
- `clone_page` nay map một `<input type="search">` trần hoặc ô tìm kiếm trong header (nhận diện qua name/placeholder/`aria-label`) sang element `input-search` gốc của storefront thay vì bỏ qua.
- `clone_page` nay bắt được `text-decoration` (giá cũ gạch ngang, link gạch chân) và các thẻ gạch ngang (`<s>`, `<del>`, `<strike>`) trong rich text được clone.

### Changed
- Lượt capture của `clone_page` (cũng dùng trong script của `get_clone_script`) nay đóng các banner xin cookie, popup newsletter, và chat widget, và cuộn tức thì thay vì cuộn mượt khi tải trước nội dung lazy, nên các lớp phủ này và các vị trí đo giữa lúc đang cuộn không còn làm bẩn các section được capture.
- `clone_page` nay phân biệt đúng hơn một thanh header ghim với một modal và lớp backdrop của nó (chỉ một thanh rộng toàn màn, ghim ngay trên cùng, và thấp hơn nửa viewport mới tính là header), nên các dialog được coi là lớp phủ cần đóng thay vì nội dung trang.
- `clone_page` nay giữ một ảnh (hoặc hộp sơn rỗng) cùng các anh em nằm đè lên nó — banner với chú thích, ảnh thẻ với nhãn — thành một box duy nhất sơn bằng ảnh đó thay vì xếp chú thích xuống dưới ảnh, và đưa các ảnh nền này vào danh sách tải lên của `rehost_images`.
- `clone_page` nay giữ hết mọi thẻ của một carousel nhiều thẻ mỗi khung, ghi số thẻ hiện cùng lúc vào `slider`, còn carousel một thẻ mỗi khung thì chỉ giữ slide đang hiện, loại chữ của các slide khác khỏi `text_coverage_pct` (báo qua một ghi chú và số ký tự bị bỏ) thay vì tính chúng là chữ bị thiếu.
- `text_coverage_pct` của `clone_page` nay không còn tính chữ ẩn trực quan (sr-only/bị cắt) vào tổng, nhưng vẫn tính chữ mờ dần về `opacity:0` sau khi đã hiện ra lúc cuộn.
- `probeColumns` (lượt đo số cột theo từng breakpoint mà `clone_page` chạy) nay bỏ qua các slide nằm ngoài khung nhìn của carousel khi đếm số cột thực sự hiển thị.

### Fixed
- `clone_page` nay lấy đúng URL thật của ảnh lazy-load từ `data-src`/`data-lazy-src`/`data-original`/`srcset` khi `src` chỉ là placeholder, thay vì bỏ qua ảnh đó vì coi như không có nguồn.
- `clone_page` không còn làm rơi chữ nằm trong một wrapper 0×0 không cắt nội dung, ví dụ một `<a>` inline bọc một mục marquee đặt absolute.
- `clone_page` không còn bắt nút prev/next của carousel thành một element của trang.

## [2.11.2] - 2026-11-28

### Fixed
- Request `/mcp` từ xa truyền phiên qua `?wsid=` thay vì `?session_id=` nay được map đúng sang header `x-webcake-session-id`; trước đây `wsid` bị bỏ qua khiến mọi lượt gọi backend bị 401.
- Luồng Connect OAuth nay từ chối phát token khi JWT của WebCake không mang claim `session_id` và cũng không có `wsid` được truyền kèm, báo lỗi rõ ràng "WebCake session (wsid) missing" thay vì phát ra một token OAuth sẽ 401 ở mọi lượt gọi.

## [2.11.1] - 2026-11-25

### Fixed
- `list_pages`, `get_page_element`, `get_page_source`, `update_page_element`, `update_page_elements`, `update_page_source`, và các lượt tra trang trong `build_page` trước đây có thể báo "Page not found" trên server hosted sau khi gọi `switch_site`, do cache danh sách trang được chia sẻ chung cho mọi account và site trong 30 giây thay vì gắn theo đúng client gọi và site hiện tại của nó.

## [2.11.0] - 2026-11-23

### Added
- Gateway `api_find`/`api_get`/`api_call` nay có thêm route `get:/api/v1/org/team_site_options`, route chọn site trong team dạng gọn.

### Changed
- `api_get`/`api_call` nay cắt gọn cả các phản hồi `data.sites` (ví dụ route cũ `all_site_in_team`) giống như các phản hồi dạng danh sách khác, áp dụng `pick` và `max_items`.

## [2.10.0] - 2026-11-23

### Changed
- Các lượt ghi metadata trang (`name`/`slug`/`is_homepage`/`settings` của trang, kể cả qua `update_page_custom_code`) nay đi qua route `ai/pages/:id/meta` của backend, áp dụng đúng `update_page` của editor và đánh dấu trang đó là được AI sửa; một backend chưa có route này (404) tự động chuyển về dùng route `update_page` thông thường, không làm mất hiệu lực các route AI khác của site.

## [2.9.0] - 2026-11-23

### Added
- `validate_page` nay kiểm tra `columns`/`rows`/`grid`/gap/vị trí ô/`constraintX`/`constraintY`/`widthUnit`/`heightUnit`/`lockCellGrid` của mọi element dạng lưới theo đúng định dạng mà chính editor của BuilderX ghi ra, báo các mã `GRID_EMPTY`, `GRID_TRACK`, `GRID_FORMAT`, `GRID_MISMATCH`, `LAYOUT_VALUE`, và `PADDING`.
- `validate_page` nay báo cảnh báo `VALUE_FORMAT` khi một giá trị `style`, `config`, hoặc `specials` được lưu ở định dạng mà các trang thật đã publish không dùng cho key đó, khai thác từ 1.229 trang thật.
- `get_element` nay trả thêm danh sách `keys.layout` mô tả đúng định dạng bắt buộc của mọi key lưới/layout và danh sách `keys.style` mô tả định dạng lưu của mọi key style theo từng type; `get_build_guide` cũng ghi đúng các định dạng layout này.

### Changed
- Việc kiểm tra lưới và tự sửa trong `build_page`/`new_section`/`update_page_source` nay áp dụng cho mọi type lưu `config.columns`/`config.rows` dưới dạng track lưới trên trang thật, không chỉ `section`, `container`, `form`, `popup`, và `carousel`.
- `build_page`, `new_section`, và `update_page_source` nay tự sửa thêm nhiều lỗi trước khi validate: giá trị `style`/`config` sai định dạng (ví dụ số trần thành `"<N>px"`, một góc `borderRadius` thành đủ bốn góc, `lineHeight` theo px đổi thành hệ số của `fontSize`), `lockCellGrid` hoặc chuỗi `config.grid` bị lệch, một hàng `rows` không viết theo dạng `min/max` của builder, và `style.padding` trên một box dạng lưới đã lưu nay được đổi thành cột/hàng đệm.
- Trang được clone nay lưu `borderRadius` theo dạng rút gọn bốn giá trị (`"Npx Npx Npx Npx"`) giống trang thật, thay vì một giá trị duy nhất.

### Fixed
- Các element dạng lưới ngoài `section`/`container`/`form`/`popup`/`carousel` (ví dụ `cart-items`, `product-overlay`) trước đây có thể được lưu mà không có `columns`/`rows` nào, khiến chúng render với chiều cao bằng 0; `build_page`/`new_section` nay tự điền một lưới hoạt động được khi lưu, và `validate_page` báo lỗi nếu vẫn còn thiếu.

## [2.8.2] - 2026-11-22

### Changed
- README nay khuyến nghị dùng `npx -y webcake-storefront-mcp@latest install`.

### Fixed
- `install` / `uninstall` nay tìm đúng mọi file config Claude Desktop trên Windows (Store package container, `Claude-Data`, `%APPDATA%\Claude`), ghi vào tất cả và in ra từng đường dẫn; một file config có BOM UTF-8 không còn khiến nó không đọc được; installer cảnh báo khi Claude Desktop vẫn đang chạy.

## [2.8.1] - 2026-11-20

### Changed
- `list_pages`, `get_page_source`, `update_page_element`, `update_page_elements`, `update_page_source`, lượt lưu `new_section` của `build_page`, `get_page_custom_code`/`update_page_custom_code`, và các lượt quét trang phía sau `search_images`/`upload_images` nay đọc source của đúng một trang (hoặc metadata trang không kèm source) qua route riêng theo từng trang của backend khi backend có, thay vì tải source của mọi trang trong site ở mỗi lần gọi.
- `update_page_element`, `update_page_elements`, `update_page_source`, và lượt lưu `new_section` của `build_page` nay chỉ gửi các node đã đổi dưới dạng patch khi backend hỗ trợ, thay vì gửi cả `source` của trang, và để backend tự build lại CSS của trang đó thay vì một lượt `/save` toàn site riêng (gửi lại cả settings, giỏ hàng và popup).
- `publish_site` và lượt build lại CSS khi ghi popup/giỏ hàng nay dùng route riêng của backend tự đọc source trang đã lưu ở phía server, thay vì tải rồi gửi lại source của mọi trang.
- Body request lớn hơn 8KB (thường là `source` của một trang lớn) nay được gửi dưới dạng gzip.
- `update_page_element`, `update_page_elements`, và `update_page_source` nay so phiên bản của trang đã lưu với phiên bản vừa đọc, trả về `page_changed` thay vì ghi đè khi trang đã được lưu ở nơi khác (editor hoặc một agent khác) trong lúc đó; gọi lại đúng lệnh đó để đọc trang hiện tại rồi áp lại chỉnh sửa.
- Backend chưa có các route riêng theo từng trang này vẫn hoạt động như trước — phần dự phòng tự động và không ảnh hưởng đến các tool trên.

### Fixed
- Lưu một trang có nhúng global section (header/footer) nay lan đúng thay đổi sang mọi trang khác cũng nhúng global section đó, và `delete_page` nay gỡ đúng trang đã xoá khỏi danh sách `pages` của từng global section; cả hai trước đây đều âm thầm không làm gì vì phần dữ liệu lồng trong response của global sections (`{ data: { global_sections: [...] } }`) bị đọc như thể đã là mảng.
- Các kiểm tra chéo trang của `validate_page` (một event target bị treo, `popup_id` của `open_popup`, `BINDING_SCOPE`) nay thấy đúng các global source của site ngay cả khi backend báo lỗi với lượt tra global source không có `component`; trước đây lỗi này bị nuốt và kiểm tra âm thầm chỉ còn dựa vào kind của trang, bỏ sót các lỗi thật.

## [2.8.0] - 2026-11-19

### Added
- `validate_page` nay cảnh báo với mã mới `EMPTY_RENDER` khi một element sẽ publish ra thành một khối rỗng vì thiếu dữ liệu mà renderer cần: `flash-sale` không có `specials.promotion_advance_id`, `text-dataset`/`video-dataset`/`layout-dataset` không có `bindings`, `notify` không có `specials.datagrid_id`, `agency` không có `specials.datagrid_id` hay `specials.agencies`, và `rating-input` nằm ngoài trang sản phẩm mà `specials.auto_hide_without_star` không được đặt là `false`.

## [2.7.0] - 2026-11-19

### Added
- `new_element` và `build_page` nay áp dụng preset mặc định của chính editor cho 35 type element (`swiper` với 3 slide, `menu` với 4 mục, `tabs`, `notify`, `breadcrumb`, `checkbox-group`, `dropdown-content`, `warehouse`, `wishlist-container`, và tương tự) mỗi khi caller không truyền `children`, để một element vừa dựng trông giống hệt khi thả ra từ picker của editor; truyền `preset:false` để bỏ qua.
- `relations` của `get_element` nay cho biết, với từng type trong 35 type có preset đó, type này chỉ hiện ra khi có dữ liệu thật của site hay đúng ngữ cảnh trang, hoặc `new_element` đã tự điền con/thiết lập mặc định của editor khi không truyền gì.
- `list_bindings` nay mô tả thêm dataset `separator` (`separator::hide_last_element`, dùng giữa các mục lặp của `bonus-items`/`cart-items`/`order-items`) và dataset `course` (một sản phẩm khoá học nằm trong `lesson-items`/`list-courses`, bind giống `product` cộng thêm `product::lesson_thumbnail` được điền phía client); một `name` binding viết theo đúng mẫu `"dataset::field"` mà editor dùng nay cũng được chấp nhận.

### Fixed
- `new_element` và `build_page` nay áp dụng đúng `specials` của caller cho cả các type element (`swiper`, `paypal-button`, `image`) mà factory của chúng trước đây bỏ qua `opts.specials`.
- Element `submenu` và `member-dropdown` dựng bằng `new_element`/`build_page` không còn đổ toàn bộ option của builder (`style`, `config`, `events`, `bindings`, các key layout) vào `specials`; chỉ còn giữ lại key rời của riêng type đó và `opts.specials` được truyền rõ, đúng với cách editor thực sự ghi.
- Kiểm tra `NOT_RENDERED` của `validate_page` (và dữ liệu type-có-render của `get_element`) nay báo đúng `purchase-history` là không render, giống `product-add-to-cart`, vì cả hai đều không có nhánh HTML builder và trước sau vẫn chỉ có CSS; `textarea` nay được nhận diện đúng là có render, không còn bị báo nhầm.

## [2.6.1] - 2026-11-19

### Added
- `validate_page` nay báo lỗi chặn lưu `PAGE_CRASH` cho `checkbox-group` không có `specials.options` hoặc `number-step` có `runtime.config.buttons_in_row` bằng 0 hay thiếu, và lỗi `INVISIBLE` cho element `text` không có `style.fontSize` cũng không có `style.font` của theme, vì mỗi lỗi này làm trắng cả trang hoặc khiến element vô hình trên trang đã publish.
- `validate_page` nay báo lỗi `NOT_RENDERED` cho `custom-layout` nằm trong `grid-product`/`slider-product` mà `specials.plugins` thiếu `store_show_extra_info`, và cảnh báo với mã mới `WRONG_SOURCE` khi `cart-droppable` bị đặt trong một section của trang thay vì trong global source giỏ hàng của site.
- `validate_page` nay cảnh báo với mã `LEAF_CHILDREN` khi `calendar-content` được gán con, vì renderer của nó không bao giờ render các con đó.

### Changed
- Kiểm tra `NOT_RENDERED` dùng bởi `validate_page` và `get_element` nay chỉ coi một type là có render khi có một nhánh HTML builder thật sự tạo ra markup (hoặc được một builder cha gọi tên), thay vì chỉ cần có nhánh renderer bất kỳ, nên một type chỉ có CSS như `warehouse-dataset` nay được báo đúng là `NOT_RENDERED`.

### Fixed
- `new_element`, `build_page`, và bước tự sửa lúc lưu nay mặc định `style.fontSize` của element `text` là `16px`, `runtime.config.buttons_in_row` của `number-step` là `3`, `specials.svg` của `wishlist` là icon trái tim mặc định, và `specials.options` của `checkbox-group` là `[]`, vì để trống bất kỳ field nào trong số này trước đây khiến element vô hình hoặc làm trắng cả trang đã publish.
- `new_element` và `build_page` nay ghi các thiết lập mà khoảng 25 type element (`tabs`, `menu`, `breadcrumb`, `tags`, `coupon`, `number-step`, và tương tự) truyền vào đúng chỗ `specials` thay vì `runtime.specials`, nơi một lượt lưu trang trước đây làm mất chúng.
- Bước tự sửa lúc lưu nay tự thêm plugin `store_show_extra_info` vào `grid-product`/`slider-product` có chứa con `custom-layout`, vì con đó trước đây không bao giờ render được nếu thiếu plugin này.

## [2.6.0] - 2026-11-19

### Added
- `validate_page` nay nhận thêm `page_id` hoặc `page_kind` để chấm một page source đúng như khi lưu, nạp loại trang đó cùng id của mọi global source của site (popup, giỏ hàng).
- `validate_page`, `build_page`, `new_section`, `update_page_element`, `update_page_elements`, và `update_page_source` nay báo lỗi chặn lưu thay vì chỉ cảnh báo khi id đích của một event (hoặc `popup_id` của `open_popup`/`close_popup`) không có ở bất kỳ section, popup, hay global source nào, và báo lỗi mới `BINDING_SCOPE` khi một binding bản ghi `product`/`post`/`blog`/`order` nằm ngoài khối lặp của nó trên một trang thuộc loại khác.
- `list_events` nay mô tả thêm sáu action chỉ renderer xử lý (`open_product`, `open_webcake_page`, `buy_it_now`, `search_keyword`, `auto_fill_value_promotion`, `none`) và sáu action tracking (`fb_tracking`, `fb_custom_tracking`, `tiktok_tracking`, `gg_conversion_tracking`, `gg_custom_event_tracking`, `chat_gpt_tracking`) mà renderer tự thêm từ các `specials` tracking của element; `validate_page` nay cảnh báo khi một trong sáu action tracking đó được đặt trực tiếp vào `events` thay vì qua specials.
- `list_bindings` nay mô tả thêm dataset `product_item` (sản phẩm của chính thẻ đó trong khối lặp `custom-layout` hoặc `product-overlay`, khác với `product` của cả trang) và dataset `warehouse` (một dòng kho trong danh sách warehouse), cùng 11 field mà renderer đọc thêm trên các dataset `blog`, `cart_item`, `customer`, `order`, `product`, và `promotion_item`.
- `new_element` và `build_page` nay tạo được type `id-number` (ô CCCD), và type này cũng được coi là một field của form, phải nằm trong `form`.
- `get_element` nay trả về một dòng tóm tắt thật, đọc từ renderer và editor đã publish, cho 92 type element mà trước đây chỉ hiện một câu chung.

### Changed
- Trường `keys[].rendered`/`no_effect` của `get_element` nay kiểm tra việc chính type được hỏi có đọc key đó không, thay vì bất kỳ type nào trên site có đọc hay không, giảm tỷ lệ key "chưa rõ tác dụng" từ 17,1% xuống 0,7% trên tổng số key.

### Fixed
- Element `post-overlay` hoặc `blog-overlay` dựng bằng `new_element`/`build_page` nay mặc định `specials.type` là `"post-overlay"`/`"blog-overlay"` thay vì `"regular"`; một danh sách bài viết/blog chỉ render đúng overlay mang type đó, nên trước đây một overlay vừa dựng xong không bao giờ hiện ra.
- Element `flash-sale` nay ghi các thiết lập vào `specials` thay vì `runtime.specials`, đúng với field mà renderer đã publish thực sự đọc.
- Sửa lại tài liệu của `get_element` cho nhiều type: field thật của `random-number` (`startNumber`/`endNumber`/`jumpNumber`, không phải `min`/`max`), `auto-number` tăng theo bước nhảy ngẫu nhiên (không phải đếm mượt), field thật của `lucky-wheel` (`datagrid_id`, `spinCounter`, `popup_id_end`, `popup_id_turn`), cách `question-container` nhân bản template, `grid-blog`/`slider-blog` liệt kê danh mục chứ không phải bài viết, binding `product::video_lesson`/`product::video_file_download` của `video-dataset`, các chế độ `discount`/`regular`/`quick-view` của `product-overlay`, và `radio-group` chỉ đóng vai trò bộ lọc, không phải field form được submit.

## [2.5.0] - 2026-11-19

### Added
- `build_page`, `new_section`, `update_page_element`, `update_page_elements`, `update_page_source`, page draft, và các lượt ghi global section/source nay chạy một bước tự sửa trước khi validate, sửa ngay tại chỗ các lỗi AI điển hình có đúng một đáp án và báo lại qua trường `fixed` mới: type bịa ra nhưng rõ nghĩa (`heading`, `div`, `img`, v.v.) được đổi sang `text`/`container`/`image`, type `row` không render được đổi sang `container`, `id` thiếu hoặc trùng được cấp mới, key style kebab-case được đổi sang camelCase, các property CSS bị ghi nhầm vào `runtime.config` được chuyển sang `runtime.style`, boolean/number bị ghi dưới dạng string (`"true"`, `"12"`) được đổi về đúng kiểu, và action sự kiện bịa ra (`navigate`, `open_url`, `scroll`, `popup`, `call`) được đổi sang action thật (`open_link`, `scroll_to`, `open_popup`, `phone_call`) cùng tên field tương ứng.
- `validate_page` nay xem trước đúng bước tự sửa mà một lần lưu sẽ áp dụng, trả về trường `fixed` cùng với các phát hiện khác, để agent thấy được điều gì sẽ tự được sửa trước khi lưu.
- `validate_page` nay chặn lưu với các mã lỗi mới: `IMAGE_HOST` khi ảnh hoặc ảnh nền lấy từ host nằm ngoài danh sách cho phép `img-src` (Content-Security-Policy) của storefront, action sự kiện mà cả catalog tool và renderer đã publish đều không biết, và event thiếu field đích bắt buộc (như `popup_id`, `toggle_id`, hay `scroll_to_id`) khiến click không làm gì cả.
- `validate_page` nay cảnh báo với các mã mới: `GRID_RANGE` khi một con được đặt vượt quá số cột/hàng grid của cha, `LINK_STYLE` khi một link trong rich text sẽ render thành màu xanh có gạch chân, `PLACEHOLDER` khi element `text` còn giữ nội dung mẫu như "lorem ipsum" hay "your heading here", và khi một property CSS bị ghi vào `runtime.config` thay vì `runtime.style`.

### Changed
- Các mã `UNKNOWN_TYPE`, `BAD_VALUE`, `NOT_RENDERED`, `OUTSIDE_FORM` của `validate_page`, cùng với dataset hoặc target binding không xác định, nay là lỗi chặn lưu thay vì chỉ cảnh báo, vì mỗi lỗi này chắc chắn hỏng trên trang đã publish.
- `new_section` nay chỉ chặn lưu vì lỗi do chính section mới thêm vào gây ra, thay vì chặn vì lỗi đã có từ trước ở nơi khác trên trang, và báo riêng các lỗi cũ đó.
- Gợi ý lưu của `clone_page` nay nêu rõ khi `IMAGE_HOST` chặn lần lưu và đề xuất chạy lại với `rehost_images:true`.

## [2.4.0] - 2026-11-19

### Added
- `get_element` nay trả về thêm trường `relations` mô tả type đó nằm trong gì / chứa gì trên trang thật, ngữ cảnh render mà nó nhận từ hoặc cho neighbour (ví dụ một field của form đọc style của form chứa nó, hoặc một item trong card đọc sản phẩm hiện tại), và đánh dấu NOT RENDERED cho type nào mà renderer đã publish không có nhánh xử lý.
- `new_row` và bộ dựng row của `new_section` nay nhận thêm `hug:true` để các cột co theo nội dung (max-content) ở mọi breakpoint, dùng cho menu, nhãn lọc, hay nhóm nút cần đứng đúng độ rộng tự nhiên thay vì chia đều cột.
- `new_row` và `new_section` nay nhận thêm `autoRows:true` để các con xếp chồng lên thành hàng cao theo nội dung thay vì theo px tối thiểu của từng con, tránh để trống khoảng trống khi font hoặc ảnh render thấp hơn dự kiến.
- `validate_page` nay cảnh báo với mã `NOT_RENDERED` khi một node dùng type mà renderer đã publish không có nhánh xử lý (ví dụ `collapse-item`, `current-location`, `row`), nêu rõ type đó để đổi sang type thực sự render được.
- `clone_page` nay chụp một phần tử `<details>` của trang nguồn thành element `collapse` native (summary trở thành `specials.name`, phần nội dung trở thành một con `collapse-content`) thay vì bỏ qua không ánh xạ được.

### Changed
- `clone_page` nay đo số cột thật của từng hàng ở độ rộng tablet, mobile, và phone ngay trên trang nguồn, thay vì đoán kiểu co 2 cột/1 cột, và dùng chính các số đo đó làm `collapse` theo breakpoint của hàng.
- `clone_page` nay cho một hàng các mục nhỏ, như nhãn lọc hay mục menu, các cột co theo nội dung (`hug`) giữ đúng vị trí khi hàng co lại, co text con theo đúng độ dài chữ thay vì độ rộng cố định, và thu nhỏ khoảng gutter desktop quá lớn ở độ rộng tablet và mobile.
- `clone_page` nay giữ các ảnh nhỏ như icon, logo, avatar ở đúng độ rộng px đã chụp được và căn giữa, thay vì để chúng giãn ra chia sẻ độ rộng cột như một ảnh lớn.
- `clone_page` nay tính chiều cao các section và container xếp chồng theo nội dung (`autoRows`) thay vì theo px tối thiểu của từng con, nhờ đó một khối không còn để trống khoảng trống phía sau khi font nhỏ hơn hoặc ảnh trên mobile co lại nhỏ hơn dự kiến.
- Luật `BAD_PARENT` mà `validate_page` áp dụng nay được rút ra từ dữ liệu trang thật — một type xuất hiện ít nhất 50 lần mà các cha của nó, tối đa ba loại và không loại nào là container chung, phủ ít nhất 99.5% số lần xuất hiện — thay cho một bảng nhỏ được curate tay trước đây, bổ sung các quan hệ như `menu-item` nằm trong `menu`, `submenu` nằm trong `menu-item`, `product-overlay` và `custom-layout` nằm trong `grid-product` hoặc `slider-product`, và các field form như `submit-button`, `coupon` nằm trong `form`.

### Fixed
- Tài liệu tham số của event `open_link` trước đây bị ghi ngược `link_target` và `link_target_url`; nay `link_target` được ghi đúng là URL còn `link_target_url` là cửa sổ mở (`_self` hoặc `_blank`).

## [2.3.0] - 2026-11-19

### Added
- Tool mới `clone_page` (nhóm `clone`) chuyển một trang web đã render thành các section BuilderX native — text, image, button, form, video, và container dạng row — không sinh embed hay custom code, dựng layout từ các box thật đã đo được của trang thay vì từ CSS (các box cạnh nhau thành một row với độ rộng cột đo được, co lại trên tablet/mobile; các box xếp chồng thành một column).
- Tool mới `get_clone_script` trả về script capture mà `clone_page` cần khi không tự mở được trang nguồn (server remote, không có Chrome local, trang yêu cầu đăng nhập), để agent chạy bằng trình duyệt của chính nó rồi truyền lại qua `snapshot`.
- `clone_page` nhận thêm tham số `rehost_images:true` để tải mọi ảnh (và icon SVG, chuyển sang PNG) lên CDN của WebCake trước khi giữ lại bản clone, vì storefront chỉ hiển thị ảnh lưu trên CDN.
- `clone_page` trả về `source_ref` (`cache:clone-N`) thay vì toàn bộ page source, và tham số `source` của `build_page` nay cũng nhận trực tiếp tham chiếu đó.

### Changed
- Mô tả của `ingest_html` nay hướng sang `clone_page` khi cần sao chép đúng y một trang đang hoạt động, còn `ingest_html` chỉ dùng để chuyển HTML tham khảo (ví dụ export từ Google Stitch/Figma/Codex) thành một blueprint cấu trúc.

### Fixed
- `validate_page` không còn báo nhầm cảnh báo `UNKNOWN_KEY` cho các marker layout nội bộ `__row`/`__cell` mà các section do `clone_page` tạo ra sử dụng.

## [2.2.0] - 2026-11-19

### Added
- `get_element` nay trả về thêm trường `keys` — một dòng cho mỗi key specials/config mà renderer của trang đã publish đọc tới, gồm ý nghĩa, kiểu dữ liệu, giá trị cho phép/đã thấy, và giá trị default; các key style của một phần được gộp vào một dòng `part{Color,FontSize,…}`, còn các key chỉ được lưu mà không có render code nào đọc tới thì liệt trong `no_effect`.
- Schema element nay dựng thêm từ hai nguồn mới được "mine": `renderer-keys.generated.json` (`npm run mine-renderer`, đọc tĩnh `lib/qwik` và `assets/render` của builderx_api) ghi lại theo từng type những key specials/config mà HTML/CSS builder đọc, giá trị default khi thiếu, và các giá trị được so sánh tới; `editor-keys.generated.json` (`npm run mine-editor`) ghi lại nhãn, loại control, và các option của select trên panel editor cho từng key.
- `validate_page` nay cảnh báo với mã `NO_EFFECT` khi một node đặt một key specials/config mà không có render code nào đọc tới với type đó, vì giá trị đó sẽ không thay đổi gì trên trang đã publish.

### Changed
- `get_element` bỏ trường `value_rules`, thay bằng `keys`; trường `attributes` không còn lặp lại các key specials/config đã có trong `keys`.
- `validate_page` nay cũng áp dụng danh sách giá trị cho phép khi các option select của editor phủ hết các giá trị thấy trên trang thật, bên cạnh các bảng enum đã curate trước đó, nâng số enum được áp dụng từ 40 lên 63 và độ phủ mô tả key từ 19% lên 83%.

## [2.1.0] - 2026-11-19

### Added
- Hai tool mới `get_page_custom_code` và `update_page_custom_code` (nhóm `site_code`) đọc và ghi custom code cho MỘT trang — `code_custom_css`, `code_custom_javascript`, `code_before_head`, `code_before_body` trong `page.settings.custom_code` — trả về `#id` và `custom_class` của các element trên trang để code nhắm trúng, kèm mức dùng so với ngân sách riêng của trang.
- `build_page` nay nhận thêm tham số `custom_code` và `native_gap` để lưu custom code riêng của trang ngay khi tạo, được kiểm tra theo `sections` của trang mới trước khi trang được tạo.
- Lượt ghi custom code cho từng trang nay compile thử JS bằng `vm.Script` để bắt lỗi cú pháp trước khi lưu, kiểm ngoặc CSS, cảnh báo khi `#id` được tham chiếu không có trên trang, bỏ `<script>` bọc thừa quanh JS, và chặn lượt ghi làm code hiện có co lại hơn một nửa trừ khi truyền `allow_shrink`.

### Changed
- Tham số `custom_code` của `update_page_source` nay ghi JS vào `page.settings.custom_code` (được storefront render) thay vì trường `page_source.custom_code` cũ không bao giờ được render; được kiểm tra và chặn theo cùng quy tắc với `update_page_custom_code`.
- `get_page_source` nay trả `custom_code` từ `page.settings` thay vì `page.source.custom_code`, và thêm gợi ý `legacy_devmode_code` khi trang vẫn còn `page_source.custom_code` cũ chưa render, để chuyển sang bằng `update_page_custom_code`.

## [2.0.0] - 2026-11-19

### Added
- 18 tool theo domain mới (`page`, `page_element`, `page_draft`, `compose`, `builder_ref`, `global_source`, `global_section`, `site_code`, `theme`, `product`, `product_category`, `promotion`, `order`, `blog`, `collection`, `cms_function`, `app`, `cached_result`), mỗi tool gom toàn bộ tool của domain đó vào một lượt gọi; chọn việc bằng tham số `action` (tên action chính là tên tool cũ, ví dụ `compose({ action: "new_section", … })`), và truyền `help:true` để lấy tài liệu cùng schema tham số đầy đủ của action đó.
- `api_get` và `api_call` nay che các giá trị nằm dưới các key như `token`, `api_key`, `secret`, `password`, `qr_data`, và cả trường `key`/`value` trần trên route cấp credential, thay bằng `"[redacted]"` thay vì trả về cho model.

### Changed
- Danh sách tool nạp sẵn (native) giảm từ 136 xuống còn khoảng 40 tool, vì mỗi tool thành viên của một domain nay được gọi qua tool theo domain tương ứng; `invoke_tool` và hướng dẫn khởi động của server vẫn nhận và mô tả mọi tên tool cũ dưới dạng một `action`.
- 139 tool chỉ bọc một lệnh gọi route đọc hoặc ghi duy nhất đã bị xoá; gọi tên tool cũ đó qua `invoke_tool` nay chỉ sang đúng lượt gọi `api_get`/`api_call` tương ứng thay vì báo lỗi, và `api_call` không còn từ chối lượt ghi vào các route đó vì không còn tool riêng nào giữ vai trò chặn nữa.
- Các nhóm tool `affiliate`, `catalog-extras`, `media`, và `sale-channels` đã bị xoá khỏi `list_tool_groups`; các route của chúng vẫn gọi được qua `api_find` / `api_get` / `api_call`.
- Hướng dẫn khởi động của server và danh sách tool cho người dùng nâng cao trên trang hướng dẫn web nay mô tả cấu trúc tool theo domain/action, và hướng người dùng sang `api_find` / `api_get` / `api_call` cho mọi thứ chưa có tool riêng.

### Fixed
- Danh mục route cho `api_find`/`api_get`/`api_call` nay chỉ được sinh từ nhánh `master` của backend (675 route) và ghi lại nhánh/commit đã dùng để sinh, kèm cảnh báo khi sinh từ nhánh khác; danh mục trước đây đã vô tình lấy thêm khoảng 100 route chỉ tồn tại trên một nhánh feature của backend, không có trên production.

## [1.42.0] - 2026-11-19

### Added
- Tool mới `api_find`, `api_get`, và `api_call` mở ra toàn bộ API backend WebCake mà token storefront có thể gọi (775 route), trong đó 552 route trước đây chưa có tool riêng; `api_find` tìm theo từ khoá và trả về "call sheet" (thông tin cần để gọi), `api_get` chạy một route chỉ đọc, còn `api_call` chạy được mọi route, với lượt ghi mặc định chạy dry run để xem trước nội dung sẽ gửi.
- `get_element` nay trả về thêm `value_rules` (giá trị hợp lệ mà `validate_page` áp dụng, các giá trị đã thấy trên trang thật, và kiểu dữ liệu không phải string của từng key) và `parents` (các container mà element đó phải nằm trong), kèm gợi ý `did_you_mean` khi tên type gõ sai.

### Changed
- `validate_page` nay kiểm tra từng element theo một schema dựng từ dữ liệu trang đã publish thật, bắt được các key bịa ra hoặc gõ sai kèm gợi ý sửa (ví dụ `content` → `specials.text`, `href` → event `open_link`, `colour` → `color`), CSS bị để nhầm vào `runtime.config`, thuộc tính style không viết kebab-case, sai kiểu giá trị, giá trị ngoài danh sách cho phép, slide nằm ngoài `swiper`, ô form nằm ngoài `form`, và tên type gõ sai.
- Lỗi và warning của `validate_page` nay có định dạng `[CODE] #id (type) where: problem → fix`, các warning trùng mã được gom lại, và kết quả có thêm số đếm `summary.by_code`.
- Mọi tool native, và `invoke_tool`, nay từ chối tham số không có trong schema của tool đó thay vì âm thầm bỏ qua.
- `api_call` từ chối lượt ghi vào route đã có tool riêng đảm nhiệm (và nêu tên tool đó), từ chối các thao tác không thể hoàn tác ở cấp tài khoản như xoá site hay chuyển quyền chủ, và báo rõ quyền WebCake nào đang thiếu khi gặp lỗi 403.

## [1.41.0] - 2026-11-19

### Changed
- Khi token phiên hết hạn ở chế độ stdio, nhiều cửa sổ/process IDE trên cùng một máy nay phối hợp qua một khóa dùng chung để chỉ một process mở trang Connect trên trình duyệt; các process khác chờ và dùng lại token mà process đó lưu, thay vì mỗi process tự mở một tab riêng.
- Server remote nay đánh dấu một token WebCake hết hạn hoặc bị từ chối là "chết" trên mọi instance đang chạy (cờ trong Redis cùng với thu hồi các token OAuth bọc nó trong store dùng chung) thay vì chỉ ở process vừa gặp lỗi, nhờ đó mọi instance đều nhất quán đưa client trở lại Connect.
- Site đã chọn và chế độ confirm của server remote nay được lưu theo từng tài khoản (Postgres, dự phòng bằng Redis hoặc bộ nhớ trong) thay vì lưu trong file cấu hình riêng của server, nhờ đó nhiều người dùng cùng lúc trên một instance remote không còn thấy hoặc ghi đè lựa chọn site và chế độ confirm của nhau.

### Fixed
- Server remote nay trả về 404 thay vì lỗi 400 chung khi một request mang `mcp-session-id` không tồn tại hoặc đã hết hạn, nhờ đó client MCP tự khởi tạo lại phiên thay vì bị kẹt.

## [1.40.0] - 2026-11-19

### Added
- Server stdio nay tự mở lại trang Connect trên trình duyệt khi token phiên hết hạn hoặc bị backend từ chối với lỗi 401, rồi tự chạy lại lệnh gọi tool bị lỗi đó một lần với token vừa gia hạn.
- Server remote nay trả về 401 kèm header `WWW-Authenticate` khi token WebCake hết hạn hoặc bị từ chối, thay vì một lỗi auth chung, để client MCP tự biết mà mở lại Connect.

### Fixed
- Biến môi trường `WEBCAKE_TOKEN` trỏ tới một token đã hết hạn nay không còn lấn át token mới hơn được lưu lại sau một lượt `login`/Connect.
- Server remote nay cho phép token OAuth Bearer vừa được gia hạn thắng giá trị `?token=`/`x-webcake-jwt` cũ trên query, và áp dụng ngay cho phiên MCP đang mở thay vì buộc phải mở phiên mới.
- Việc refresh token OAuth và resolve access token nay từ chối JWT WebCake đã hết hạn hoặc bị đánh dấu chết thay vì cấp lại nó, nhờ đó một phiên đã chết buộc phải kết nối lại hoàn toàn thay vì lặp lại lỗi trong âm thầm.

## [1.39.0] - 2026-11-13

### Added
- Tool mới `preview_page` chụp ảnh bản nháp đã lưu (chưa publish) ở cả độ rộng máy tính và điện thoại qua host xem trước của chính editor, nhờ đó có thể xem lại và sửa bằng `update_page_element`/`update_page_elements` trước khi `publish_site`.
- `dry_run` của `publish_site` nay chạy một lượt preflight: kiểm tra mọi trang đã lưu bằng `validate_page`, mức dùng script/CSS của site so với ngân sách code, và độ phủ breakpoint; lượt publish thật bị chặn khi preflight còn lỗi.
- `publish_site` nay tải lại trang chủ trên live sau khi publish và báo `success:false` kèm lỗi cụ thể (ví dụ danh sách breakpoint rỗng) nếu site vẫn hỏng, thay vì chỉ tin vào phản hồi của API publish.
- `validate_page`, và do đó `build_page`, `new_section`, `update_page_source`, `update_page_element(s)`, `update_global_source_element(s)`, nay cũng bắt các dạng dữ liệu làm trắng trang live hoặc trắng editor: phần tử null trong `children`, `specials`/object breakpoint không phải object, breakpoint thiếu `style`/`config`, `widthUnit` không hợp lệ, constraint rỗng, và `columns`/`rows`/`grid` sai định dạng.

### Changed
- `build_page`, `new_section`, `update_page_source`, và `create_page` nay lưu lại qua đúng pipeline mà editor dùng: mỗi lượt ghi dựng lại CSS đã build của trang, đẩy các sửa đổi header/footer sang mọi trang có nhúng chúng (chỉ khi lượt ghi đó thực sự thay đổi), và gửi kèm giỏ hàng cùng popup trong lượt lưu để lên live kèm CSS riêng thay vì bị bỏ qua.
- `create_page` nay tạo trang mới với sẵn một section grid trống, giống với trang editor tạo ra, thay vì một `sections` rỗng.
- `update_page` nay không còn báo lỗi server khi đổi tên một trang chưa có `seo.title`; tool sẽ gán sẵn tiêu đề mặc định của editor trước.
- `update_page_element(s)` và `update_global_source_element(s)` nay ghi `style`/`config` vào đúng các khóa breakpoint của trang như editor làm (trước đây ghi vào `node.style` mà renderer không đọc), và nhận cả hai cách viết `font-size` và `fontSize`.
- Code tùy biến của site đã vượt ngân sách script/CSS nay không thể tăng thêm dù chỉ một chút trong một lượt ghi; chỉ được phép thu nhỏ hoặc thay đổi code, bịt lại đường cho phép site tăng dần CSS vượt ngưỡng qua từng lần sửa nhỏ rồi cuối cùng không publish được.
- Các section do `build_page`/`new_section` dựng ra nay dùng đúng grid mặc định của site, `specials.element_async` nay được tự động gán khi breakpoint của một node thực sự khác nhau, các con trong carousel nay xếp theo hàng như editor, và các element `container`/`form`/`popup` rỗng nay có grid 1x1 thay vì cao bằng 0.
- `delete_page` nay cũng gỡ trang đã xoá khỏi danh sách trang của mọi global section, giống hành vi xoá trang của editor.
- Quy trình dựng trang trong `get_build_guide` nay kết thúc bằng `preview_page` trước khi `publish_site`, và nêu rõ form liên hệ/thu thập lead/đăng ký nhận tin phải dùng `specials.type: "subscribe"` thay vì để trống loại.

### Fixed
- Sơ đồ 3D "cách hoạt động" trên trang hướng dẫn web nay không còn nhấp nháy các nhãn ở góc trước khi chúng chuyển động vào đúng vị trí trong lúc three.js đang tải.

## [1.38.0] - 2026-11-05

### Changed
- Lệnh `install` nay không còn hỏi gì: mở thẳng trang kết nối prod trên trình duyệt và ghi cấu hình vào mọi ứng dụng AI phát hiện được trên máy (Claude Desktop, Claude Code, Cursor, Windsurf, Augment/VS Code, Codex, Antigravity, Gemini CLI, Cline, Kiro, OpenCode); wizard hỏi từng bước cũ (chọn môi trường, đăng nhập trình duyệt hoặc dán token, chọn IDE) nay chỉ chạy khi thêm cờ `--dev`.
- `install` nay ghi cấu hình VS Code / Augment vào khóa `servers` kèm `type: "stdio"` thay vì `mcpServers`, đúng với khóa VS Code thực sự đọc.
- `install` nay chạy `claude mcp add` kèm `--scope user` để đăng ký server theo tài khoản thay vì chỉ có tác dụng trong thư mục đang chạy lệnh.
- `install` nay sao lưu file cấu hình IDE trước khi sửa (`<file>.webcake-storefront-mcp-backup`) và bỏ qua việc ghi nếu nội dung tạo ra không đổi.
- `install` nay không còn dừng cấu hình các IDE còn lại khi một ứng dụng bị lỗi; ứng dụng đó được báo là bị bỏ qua và các ứng dụng khác vẫn tiếp tục.
- `uninstall` nay cũng xoá entry của server khỏi vị trí cũ `~/.vscode/mcp.json` và khỏi cả hai khóa `mcpServers` và `servers` của một file cấu hình.
- Phần "cách hoạt động" trên trang hướng dẫn web nay là sơ đồ 3D tương tác (bạn → trợ lý AI → WebCake MCP → cửa hàng của bạn) dựng bằng three.js, chỉ tải khi cuộn tới gần phần đó và tự chuyển về danh sách bước dạng chữ nếu tải lỗi.
- Hướng dẫn cài đặt trên trang web nay mô tả việc bấm "Kết nối" trên trang do lệnh install mở ra, thay vì chọn IDE từ một lượt hỏi.
- Độ tương phản chữ trên trang hướng dẫn web nay được tăng trên cả giao diện sáng/tối và máy tính/điện thoại để đạt tỉ lệ tương phản 4.5:1.

### Fixed
- `login` nay không còn dùng lại `api_url` staging đã lưu từ trước khi mở trang kết nối prod, vốn có thể ghép một lượt đăng nhập prod với api base staging đã cũ.
- Khối lệnh ở phần hướng dẫn cài đặt trên trang hướng dẫn web nay không còn bị tràn ngang trên điện thoại.

## [1.37.0] - 2026-11-04

### Added
- Hướng dẫn "native first" mới nay được chèn vào build guide của `get_build_guide`, custom-code guide của `get_http_function` và `get_site_custom_code`, cùng hướng dẫn khởi động của server: một thứ tự ưu tiên (element native → cài đặt của element → app có sẵn → app CMS kèm script nối nhỏ → snippet bên thứ ba), bảng tra nhu cầu → element, và ngân sách code cho site/trang.
- `update_site_custom_code`, `append_site_custom_code`, và `custom_code` của `update_page_source` nay nhận tham số `native_gap` để giải thích lý do cần đoạn code vượt ngân sách hoặc giống UI/dữ liệu, và mọi tool ghi code hoặc source (`update_site_custom_code`, `update_page_source`, `update_page_element`, `batch_update_page_elements`, `update_global_source`, `update_global_source_element`, `batch_update_global_source_elements`) nay nhận tham số `allow_shrink` để chủ động thu nhỏ nội dung khi native element đã thay thế đoạn code quá khổ.
- Lượt đọc đầy đủ các trường của `get_site_custom_code` nay có thêm trường `_budget` báo mức dùng script/CSS so với ngân sách code của site.

### Changed
- `update_site_custom_code` và `append_site_custom_code` nay từ chối đoạn code vượt ngân sách script/CSS của site hoặc có dấu hiệu là UI/dữ liệu nhúng trong code (thẻ HTML, lệnh dựng DOM, các object JSON, nguyên một tài liệu HTML được dán vào, quá nhiều `!important`), trừ khi `native_gap` giải thích vì sao không element hay app nào đáp ứng được nhu cầu đó.
- `validate_page`, và do đó `add_section` cùng `update_page_source`, nay cũng chặn các text element chỉ chứa JSON làm chỗ để script điền vào, và giới hạn tổng lượng `custom_css` cộng embed code trên một trang hoặc global source, nhưng chỉ xét phần nội dung mà lượt lưu MỚI THÊM vào nên các trang/site cũ đã quá khổ vẫn lưu được.
- `update_page_content` và `update_global_source_contents` nay từ chối các bản dịch có trường `text` là JSON giữ chỗ thay vì nội dung thật.
- `update_site_settings` nay từ chối thay đổi trực tiếp các trường `code_before_head`, `code_before_body`, `code_custom_javascript`, `code_custom_css`, và hướng người gọi sang `update_site_custom_code` — nơi áp dụng các kiểm tra native-first.
- Phần phát hiện tài liệu HTML nguyên trang trong `validate_page` và `update_page_source` nay cũng xét `specials.iframe` của element `googlemap`, không chỉ `specials.htmlCode` của node `embed`.
- Mô tả trường `custom_class`/`custom_css` trên mọi element nay hướng AI dùng `runtime.style`/`runtime.config` trước.
- Hướng dẫn của `get_http_function` nay trỏ đúng sang `edit_http_function` (action `"add"`/`"replace_function"`) để deploy function, thay vì `update_http_function` — tool này ghi đè toàn bộ file.

### Fixed
- `set_image_alts` nay từ chối `alt_path` không thực sự trỏ tới trường alt, thay vì âm thầm ghi đè lên một thuộc tính khác của element.

## [1.36.2] - 2026-10-29

### Fixed
- `publish_site`, `create_global_section`, `delete_global_section`, `update_site_custom_code` và `append_site_custom_code` nay báo lỗi rõ ràng thay vì âm thầm lưu site settings rỗng khi không đọc được hoặc không parse được settings hiện tại.
- Các thao tác ghi trên nay luôn đảm bảo `settings.breakpoints` là một object hợp lệ trước khi lưu, tự động dùng breakpoints mặc định khi giá trị bị thiếu hoặc sai định dạng, vì trước đây giá trị rỗng/thiếu khiến backend build CSS mà không có media query.

## [1.36.1] - 2026-10-27

### Changed
- `get_build_guide` và mô tả tool `ingest_html` nay nêu rõ `embed` chỉ là phương án cuối: dựng native mọi thứ có thể bằng `new_section`, chỉ dùng `embed` cho phần duy nhất không element nào làm được (widget bên thứ ba, đoạn mã tracking, animation tuỳ biến).

### Fixed
- `validate_page` và `update_page_source` nay chặn lưu trang khi `specials.htmlCode` của một node `embed` chứa nguyên một tài liệu HTML (`<!doctype`/`<html`/`<body`) — trước đây vẫn lưu được và render thành iframe sandbox cao cố định mà Google không index, link không mở được trang của site, form không gửi về WebCake.
- `validate_page` nay cảnh báo khi `specials.htmlCode` của node `embed` chứa `<form>` hoặc link nội bộ (`href="/…"`), vì cả hai đều không hoạt động trong iframe sandbox của embed và cần được dựng lại bằng element native.

## [1.36.0] - 2026-10-22

### Added
- Tool mới `invoke_read_tool` chạy bất kỳ tool chỉ-đọc nào (`list_*`/`get_*`/`search_*`, tức tool có `readOnlyHint`) qua gateway theo tên, nhờ đó client nào bắt duyệt tay cho `invoke_tool` có thể tự cho phép các lượt tra cứu thay vì hỏi ở mọi lần đọc.

### Changed
- `list_promotions` nay đi hết tất cả các trang kết quả (tối đa 2000 dòng) thay vì chỉ trả về trang đầu, mỗi dòng có thêm `pos_id` (khác null nghĩa là đã đồng bộ với POS); phản hồi có thêm `summary` gồm `total`, `linked_pos`, `not_linked_pos`, `activated`, và bỏ `coupon_info` khỏi từng dòng (dùng `get_promotion` để xem đầy đủ quy tắc).
- `search_promotions` cũng tìm trên toàn bộ các trang, lọc `term` và `is_activated` ở backend trong khi `type`/`status` lọc tại chỗ, và không còn nhận tham số `page`/`limit`.
- `list_apps` nay trả về `installed[]` (`id`, `type`, `name`, `enabled`) và `not_installed[]` (tên các app) thay vì một mảng `apps[]` duy nhất, và không còn trả về `settings` của app vì có thể lộ khoá của bên thứ ba như Zalo.
- Hướng dẫn khám phá tool và phần mô tả của `search_tools`/`list_tool_groups` nay trỏ các lượt tra cứu chỉ-đọc sang `invoke_read_tool` thay vì `invoke_tool`.

### Fixed
- Request API không còn treo vô hạn khi phần body của phản hồi bị treo sau khi đã nhận header; bộ đếm thời gian timeout nay bao luôn cả việc đọc body chứ không chỉ phần phản hồi ban đầu.

## [1.35.0] - 2026-10-22

### Added
- Tool mới `get_site_subscription` đọc gói cước của site (mặc định site hiện tại): `plan_name`, `status` (`active` | `expired` | `pending_payment` | `none`), `expired_at`, `days_left`, thời gian ân hạn 15 ngày, và lịch sử mua gói đã lọc bỏ thông tin thanh toán nhạy cảm.
- Tool mới `count_my_sites` đếm site cá nhân của tài khoản: đang hoạt động, đã xoá (thùng rác), đang có gói kèm số lượng theo từng gói, chưa có gói, hết hạn, chờ thanh toán, và site dùng tên miền riêng đã xác minh (báo `checked/total` khi vượt `max_sites`).
- Tool mới `list_plans` liệt kê danh mục gói cước.

### Changed
- `list_my_sites` nhận `filter` (`all` | `removed`) và trả thêm `status`, `slug`, `published_at`, `has_custom_domain` cho từng site.
- `list_my_sites` nay trả về domain chính (`primary_domain.domain`) trong `domain` và thêm trường `custom_domain_verified`.
- `list_apps` nay lấy danh sách app từ `apps`, rồi `data.apps`, rồi `data` (nếu là mảng), và thêm `is_active` vào mỗi app vì backend dùng `is_active`/`is_removed` thay vì `status`.

## [Unreleased]

### Added
- Tool mới `get_site_subscription` đọc gói cước của site (mặc định site hiện tại): `plan_name`, `status` (`active` | `expired` | `pending_payment` | `none`), `expired_at`, `days_left`, thời gian ân hạn 15 ngày, và lịch sử mua gói đã lọc bỏ thông tin thanh toán nhạy cảm.
- Tool mới `count_my_sites` đếm site cá nhân của tài khoản: đang hoạt động, đã xoá (thùng rác), đang có gói kèm số lượng theo từng gói, chưa có gói, hết hạn, chờ thanh toán, và site dùng tên miền riêng đã xác minh (báo `checked/total` khi vượt `max_sites`).
- Tool mới `list_plans` liệt kê danh mục gói cước.

### Changed
- `list_my_sites` nhận `filter` (`all` | `removed`) và trả thêm `status`, `slug`, `published_at`, `has_custom_domain` cho từng site.
- `list_my_sites` nay trả về domain chính (`primary_domain.domain`) trong `domain` và thêm trường `custom_domain_verified`.
- `list_apps` nay lấy danh sách app từ `apps`, rồi `data.apps`, rồi `data` (nếu là mảng), và thêm `is_active` vào mỗi app vì backend dùng `is_active`/`is_removed` thay vì `status`.

## [1.34.1] - 2026-10-14

### Fixed
- Cảnh báo "not a container" của `validate_page` nay chỉ xuất hiện với các element leaf thật sự (`text`, `image`, `button`, các input, dataset...); các element dạng container như `swiper`, `grid-product`, `post-list`, `member-bar` không còn bị cảnh báo sai khi có children, dù factory của chúng mặc định không tạo children nào.
- `build_page`, `add_section` và các thao tác ghi khác có áp dụng breakpoint của site nay coi breakpoint rộng nhất (không giới hạn trên) là view desktop, nhờ đó site chỉ định nghĩa một breakpoint duy nhất không còn bị áp layout điện thoại ở mọi nơi.
- Kết quả tra breakpoint của site bị lỗi nay không còn được cache lại, nhờ đó lần lưu trang kế tiếp sẽ thử lại thay vì mãi mãi rơi về bốn breakpoint chuẩn.

## [1.34.0] - 2026-10-14

### Added
- Tool mới `list_section_templates` để duyệt thư viện mẫu section do designer tạo (theo danh mục, tìm kiếm bằng `term`, có thumbnail) làm điểm khởi đầu cho một section thay vì soạn từ đầu.
- `add_section` nay nhận thêm tham số `template: { category_id, id }` để chèn một section từ thư viện (lấy từ `list_section_templates`) thay vì chỉ nhận `section` tự dựng.
- Các element BuilderX mới `wishlist-container`, `wishlist-item` và `wishlist-empty` để dựng trang wishlist, cùng dataset binding mới `wishlist_item` (`product_name`, `product_price`, `product_original_price`, `product_image`, `product_short_description`).
- Các element BuilderX mới `otp-method` và `list-courses`.
- 13 action event mới khớp với bộ action của editor (`filter`, `change_language`, `change_text_style`, `open_product_link`, `add_bonus_product_to_cart`, `send_botcake_mess`, `delete_customer_address`, `course_submit`, `auto_next_track`, `play_video`, `close_search_droppable`, `bold`, `create_article`), mỗi action kèm đúng các trường bắt buộc/tùy chọn thật.
- `validate_page` nay cảnh báo khi một node ở cấp cao nhất không phải section, khi children được đặt trên một element không phải container, khi submit button nằm ngoài form, và khi binding `wishlist_item` nằm ngoài `wishlist-item`.
- `get_site_info` nay trả về `preview_img`, ảnh chụp trang chủ mới nhất (bản desktop và mobile); phản hồi của `publish_site` nay có ghi chú khi nào bộ ảnh mới sẽ sẵn sàng.

### Changed
- `build_page`, `add_section`, các thao tác ghi global section và `commit_page_draft` nay đọc breakpoints tùy chỉnh của site và ánh xạ lại style `bp1`-`bp4` được sinh ra theo đúng breakpoints đó, nhờ đó trang hiển thị đúng trên các site không dùng bốn breakpoint chuẩn.
- Việc kiểm tra target của event trong `validate_page` nay xác thực cả các trường target dạng danh sách (ví dụ `filters` của action `filter`), không chỉ id đơn lẻ.
- `get_build_guide` nay mô tả hiệu ứng chuyển động (`runtime.config.animation`, cú pháp `<span>` cho chữ chạy/animated words, thời lượng hover) và các preset typography (`var(--font_N)`), đồng thời nói rõ sticky/pinned áp dụng được cho text, image, button, shape và container, không chỉ riêng section.
- Mô tả của element `wishlist` nay nói rõ nó không có sẵn hành vi click và cần gắn thêm event `open_page` trỏ tới trang wishlist.

## [1.33.2] - 2026-10-14

### Added
- Kết quả trả về của `list_orders` nay có thêm trường `status_name` bên cạnh `status` dạng số.
- `list_page_contents` nay nhận thêm tham số tùy chọn `language_code` (đi kèm `page_id`) để đọc trực tiếp content map của một bản dịch, thay vì chỉ liệt kê.

### Changed
- Tham số lọc `status` của `list_orders` nay ghi rõ enum trạng thái thật của backend (`new`, `submitted`, `shipped`, `delivered`, `returning`, `returned`, `canceled`, `removed`, `packing`, `pending`, `waiting`, `wait_print`, `printed`, `part_returned`, `received_money`, `wait_submit`, `ordered`, `draft`, `blocked`) thay vì các mã tự đặt trước đây, và nói rõ rằng bỏ trống (hoặc truyền `-1`) sẽ trả về mọi đơn hàng trừ `removed`/`blocked`.
- `get_build_guide` và mô tả của element `section` nay mô tả đúng `runtime.config.position` (`sticky` so với `pinned`) cùng ý nghĩa thật của `stickyPosition`/`stickyTop`/`stickyBottom` và `fixedPosition`/`fixedTop`/`fixedLeft`/`fixedRight`/`fixedBottom`, thay cho mô tả chỉ có `stickyPosition` trước đây.
- Mô tả của element `popup` và `get_build_guide` nay ghi đúng các trường trigger tự mở trong `specials` (`openPopupAction`, `timeOpenPopup`, `target`, `page_ids`, `countOpenPopup`) thay vì các tên trigger tự đặt trước đây.

### Fixed
- `find_customer` và `send_mail` không còn bị lỗi 401 Unauthorized: các route `cms_function` phía dưới nay xác thực bằng CMS admin token của site thay vì session JWT.
- `update_page_content` nay ghi dữ liệu qua đúng endpoint cập nhật đa ngôn ngữ thay vì một endpoint chỉ-đọc, nhờ đó các thay đổi bản dịch được lưu thật.
- Cơ chế an toàn chống mất dữ liệu của `update_page_content` nay so sánh với nội dung hiện có thật của đúng `page_id` và `language_code`, thay vì một lệnh liệt kê mà tham số `page_id` bị backend bỏ qua.
- Element `cart-icon` được tạo qua `new_element`/`build_page` nay có sẵn event click → `open_cart` mặc định, nhờ đó cart icon vừa tạo sẽ mở giỏ hàng thay vì không phản hồi khi bấm.

### Removed
- Gỡ bỏ tool `sync_sitemap` và `rebuild_sitemap`: các route backend tương ứng đã bị xóa, vì sitemap nay được tạo tự động tại thời điểm render.

## [1.33.1] - 2026-10-14

### Changed
- `create_product`, `create_product_category`, `create_blog_category` và `create_article` không còn nhận tham số `seo`; hãy đặt SEO sau khi tạo bằng `update_product`, `update_product_category`, `update_blog_category` hoặc `update_article` tương ứng, như mô tả của từng tool create đã chỉ ra.

## [1.33.0] - 2026-10-14

### Added
- Mọi tool, dù được đăng ký native hay được tiếp cận qua search gateway (`search_tools`/`invoke_tool`/`list_tool_groups`), nay đều có thêm annotation `readOnlyHint` và `destructiveHint` được suy ra từ tiền tố động từ trong tên tool (ví dụ các tool `list_`/`get_`/`search_`/`validate_` được đánh dấu read-only, các tool `delete_`/`remove_`/`uninstall_` được đánh dấu destructive), nhờ đó client MCP có thể tự động cho phép các lệnh đọc và cảnh báo trước các lệnh phá hủy.
- Nhóm tool mới dạng on-demand `image_seo` ("Image alt / SEO audit") gồm `scan_unique_images`, `read_image`, `read_images`, `list_image_elements`, `fetch_images_for_alt_fill` và `set_image_alts`, có thể xem qua `list_tool_groups` và gọi qua `search_tools` + `invoke_tool`.

### Changed
- `scan_unique_images`, `read_image`, `read_images`, `list_image_elements`, `fetch_images_for_alt_fill` và `set_image_alts` không còn thuộc nhóm `web` luôn được tải sẵn; các tool này nay được tải theo yêu cầu dưới nhóm `image_seo` mới (qua `WEBCAKE_TOOLS` hoặc `search_tools`/`invoke_tool`), giúp giảm số lượng tool native được tải theo mặc định.

## [1.32.0] - 2026-10-14

### Changed
- Server nay phục vụ thêm icon dạng raster PNG (`/favicon.ico`, `/favicon.png`, `/icon.png`, `/apple-touch-icon.png`) bên cạnh favicon SVG hiện có, và khai báo `title`, `websiteUrl`, `icons` trong `serverInfo` của MCP, nhờ đó các client bỏ qua favicon SVG (ví dụ danh sách connector của claude.ai, vốn sẽ hiển thị hình quả địa cầu mặc định) sẽ hiển thị đúng logo thương hiệu WebCake.

## [1.31.13] - 2026-10-09

### Added
- `create_product`, `update_product`, `create_product_category`, `update_product_category` và `create_blog_category` nay nhận thêm đối tượng `seo` để ghi `meta_tags`, cùng kiểu schema SEO mà `create_article`/`update_article` đang dùng (`page_title`, `meta_description`, `page_keywords`, `og_title`, `og_description`, `og_image`).
- Đối tượng `seo` dùng chung cho bài viết/sản phẩm nay có thêm các trường nâng cao: `canonical`, `og_site_name`, `og_type`, `og_url`, `robots`, `structured_data` (JSON-LD), `custom_tags` và `remove_tags`.
- Đối tượng `seo` của trang trong `create_page`, `update_page`, `build_page` và `commit_page_draft` nay có thêm các trường nâng cao: `thumbnail_alt`, `author`, `canonical`, `og_site_name`, `og_type`, `og_url`, `robots`, `markups` (dữ liệu có cấu trúc), `site_name_markup` và `hidden_meta_tags`.
- Tool mới `update_blog_category` để cập nhật tên, mô tả, ảnh, slug và `seo` của một danh mục blog.
- Tool mới `set_translation_seo` để đặt `meta_tags` cho bản dịch của một sản phẩm, bài viết, danh mục sản phẩm hoặc danh mục blog theo ngôn ngữ chỉ định, mà không ảnh hưởng tới tên, slug hay nội dung đã dịch.

### Changed
- `update_product` nay vẫn áp dụng đối tượng `seo` được truyền vào dù không có trường nào khác của sản phẩm thay đổi (trước đây yêu cầu phải có ít nhất một trường khác ngoài `seo`).
- `update_page` nay nhận riêng tham số `seo` (gộp vào `settings.seo`) và `settings` (gộp vào settings hiện có của trang) thay vì chuyển thẳng một object params dạng phẳng xuống backend.
- `create_appointment_calendar` nay yêu cầu bắt buộc `assignee_id` và `appointment_address_id` (trước đây là tùy chọn), vì một calendar luôn là lịch làm việc của một nhân viên tại một địa chỉ; mô tả tool nay cũng hướng dẫn dùng `duplicate_appointment_calendars` để sao chép giờ làm cho nhiều nhân viên.
- `create_appointment_calendar` và `update_appointment_calendar` nay kiểm tra `config_weekdays` (key của thứ trong tuần, `is_active`, tối đa 3 khoảng `{start_time,end_time}`) và `config_days` (ngày cụ thể, tối đa 3 khoảng) theo schema chặt chẽ, tự sắp xếp lại thứ tự các ngày trong tuần từ thứ Hai đến Chủ Nhật, và tự gắn id cho các ngày điều chỉnh riêng, thay vì nhận record tùy ý.
- `create_appointment_calendar` nay mặc định `config_weekdays` là mỗi ngày làm việc từ 08:00-23:00 (chia thành ba khoảng) khi không được truyền vào, khớp với giờ mặc định của dashboard, thay vì để trống giờ làm việc trong tuần.

### Fixed
- `update_page`, `create_page`, `build_page` và `commit_page_draft` không còn xóa mất `settings` hiện có của trang (ví dụ `page_mask`, `seo`) khi chỉ đổi slug, tên hoặc cờ trang chủ: các tool này nay đọc settings hiện tại của trang rồi gộp cùng thay đổi được yêu cầu trước khi gửi lại, thay vì để backend thay `settings` bằng `null`.
- `create_page`, `build_page` và `commit_page_draft` nay trả về trường `warning` trong kết quả khi việc áp dụng slug, cờ trang chủ hoặc `seo` sau khi tạo trang bị lỗi, thay vì âm thầm bỏ qua lỗi đó.

## [1.31.12] - 2026-10-09

### Added
- `create_article` và `update_article` nay nhận thêm đối tượng `seo` (`page_title`, `meta_description`, `page_keywords`, `og_title`, `og_description`, `og_image`) để ghi vào đúng các trường `meta_tags` mà các panel SEO của dashboard sử dụng; với `update_article`, truyền `""` cho một trường sẽ xóa trường đó còn các tag SEO khác đang có vẫn được giữ lại.

## [1.31.11] - 2026-09-11

### Changed
- `create_site` và `create_site_from_template` nay đánh dấu site mới với `by_ai: "mcp"` (lưu vào cột `sites.by_ai` ở backend), mở rộng dấu hiệu AI-tạo vốn chỉ áp dụng cho trang sang cả site.

## [1.31.10] - 2026-09-08

### Added
- `list_articles` nay nhận thêm tham số `term` để tìm bài viết theo tiêu đề hoặc slug, và kết quả trả về nay có thêm `page` và `limit` bên cạnh `total`.
- `update_article` nhận thêm các trường mới: `images` (ảnh bìa/thư viện ảnh), `remove_category_ids` (bỏ bài khỏi danh mục), `tags` (ID tag của bài viết), và `published_at` (đặt ngày xuất bản/hiển thị).
- `delete_article` nhận thêm `ids` để xóa nhiều bài viết trong một lần gọi, bên cạnh `id` đơn lẻ đã có.

### Changed
- `list_articles` khi lọc theo `category_id` nay dùng một endpoint riêng cho từng danh mục, đây là view công khai nên sẽ loại bỏ các bài viết đang ẩn hoặc hẹn giờ đăng trong tương lai.
- `update_article` nay áp dụng thay đổi theo một chuỗi lệnh có thứ tự (đổi tên trước khi áp dụng slug tùy chỉnh), nhờ đó có thể vừa đổi tiêu đề vừa đặt slug tùy chỉnh trong cùng một lần gọi mà không bị slug tự sinh ghi đè.

### Fixed
- `list_articles`, `get_article`, `update_article` và `delete_article` không còn bị lỗi 401 Unauthorized: các tool này nay gọi dashboard blog API (xác thực bằng cùng token phiên mà builder dùng) và route công khai cho chi tiết bài viết, thay vì các route chỉ dành cho CMS admin mà token phiên của storefront không bao giờ xác thực được.
- Bước dọn bài viết mẫu trong `create_site` nay xóa hàng loạt trong một yêu cầu duy nhất thay vì xóa từng bài một, nên một lần xóa thất bại sẽ không còn khiến các bài viết mẫu còn lại bị bỏ sót.

## [1.31.9] - 2026-09-07

### Added
- Các trang được tạo bởi `create_page`, `build_page` và `commit_page_draft` nay được đánh dấu `by_ai: "mcp"` (lưu vào cột `pages.by_ai` ở backend) để builder có thể gắn nhãn các trang do AI tạo.

### Changed
- `create_page`, `build_page`, `start_page_draft` và `commit_page_draft` nay kiểm tra trang đã tồn tại trước khi tạo mới: một trang `main` (trang chủ), `error` hoặc `maintain` bị trùng, hoặc một `slug` đã được dùng trên site, sẽ bị từ chối kèm id của `existing_page` đang xung đột để bạn chỉnh sửa trang đó tại chỗ (`replace_page_source` / `add_section` / `update_page`) thay vì tạo ra một bản sao ẩn; các lệnh gọi `dry_run` báo `blocked: true` kèm cùng thông tin xung đột. Chỉ trang `custom` là vẫn không giới hạn.
- `get_build_guide` nay ghi rõ quy tắc mỗi site chỉ có một trang cho các loại `main`, `error` và `maintain`, đồng thời làm rõ rằng các trang `store`, `member`, `blog` và `custom` được giữ duy nhất theo `slug` thay vì theo loại.

## [1.31.8] - 2026-06-29

### Fixed
- Các phần tử được đặt bởi `new_section`, `new_row` và `build_page` mà lấp đầy ô lưới (text, image, container, columns, repeaters) nay nhận `constraintX: ["left","right"]` (stretch) thay vì `["centerLeft"]` (center), sao cho các phần tử cùng hàng thẳng hàng sát lề thay vì co lại theo nội dung và bị lệch (lỗi căn chỉnh "cắn left-top / không thẳng hàng").
- `buildElement` nay tự điền `opts.config` và `opts.style` vào `runtime` cho các factory vốn bỏ qua chúng (ví dụ `createContainer`, `createMenu`), khắc phục trường hợp `config.isHidden` bị mất khiến thanh điều hướng chỉ dành cho mobile vẫn hiển thị trên desktop.

### Changed
- Factory `button` nay mặc định có chiều rộng theo nội dung (`widthUnit: "auto"`) với padding ngang 28 px và nhãn căn giữa, thay vì thanh rộng cố định 142 px, để các nút CTA độc lập co lại vừa với chữ thay vì kéo dài hết ô.
- Factory `submit-button` nay mặc định cao 48 px với padding ngang 24 px và nhãn căn giữa, để nút submit trong form không còn hiển thị như một dải mỏng không có kiểu.
- `build_page`, `new_section` và `new_row` nay tự thu nhỏ font lớn (fontSize ≥ 22 px, khoảng 0,86× trên tablet và 0,72× trên mobile) và ảnh cao (height > 320 px) ở các breakpoint nhỏ hơn theo mặc định; diff `responsive` tường minh trên một node vẫn được ưu tiên.
- `new_element` (và `buildElement` nội bộ) nay nhận `opts.align` (`"left"` | `"center"` | `"right"` | `"fill"`) cho bất kỳ loại phần tử nào; `"fill"` đặt `constraintX: ["left","right"]` kèm `widthUnit: "%"` / `relWidth: 100` để phần tử trải rộng hết cột.
- `get_build_guide` được cập nhật với: quy tắc căn chỉnh ô lưới (stretch vs. center, khi nào dùng cái nào), hướng dẫn kích thước nút và cách dùng `opts.align`, mặc định tự động responsive, và mẫu hai-nav dùng `isHidden`-swap đã được xác minh để tạo mobile menubar đáng tin cậy.

## [1.31.7] - 2026-06-26

### Fixed
- `build_page`, `create_page`, `update_page` và `commit_page_draft` nay tự động loại bỏ dấu `/` đầu dòng khỏi `slug` trước khi lưu; các slug kiểu `/cart` trước đây sẽ bị 404 trên storefront vì storefront chỉ khớp với đoạn path thuần túy không có dấu gạch chéo.
- Các section được tạo bởi `new_section` và `build_page` nay áp dụng padding dọc thông qua các hàng spacer grid trên/dưới trong `runtime.config` thay vì dùng `paddingTop`/`paddingBottom` CSS vốn bị storefront renderer bỏ qua trên section.
- Các phần tử con được xếp bởi `new_section` và `new_row` nay mặc định `widthUnit:"%"` và `relWidth:100` trong `runtime.config`, loại bỏ lỗi `width: %;` không hợp lệ khiến các phần tử bị render với chiều rộng bằng 0.
- `create_product` nay mở rộng các trục thuộc tính thành tích đề-các của các biến thể, mỗi biến thể mang đúng các mục `fields` với `id` riêng, để bộ chọn biến thể trên storefront có giá trị hiển thị; `product_attributes` nay cũng bao gồm `id` và danh sách `keyword` (gồm `keyValue` và `value` cho mỗi mục) theo yêu cầu của bộ chọn.

## [1.31.6] - 2026-06-26

### Removed
- Các tool `scaffold_store_pages`, `scaffold_global_sections` và `scaffold_popup` đã bị xóa; các trang nay được tổ hợp tự do từ các phần tử bằng `new_section`, `new_element`, `new_row` và `build_page`.

### Added
- Tool mới `get_page_schema` trả về JSON Schema (Draft 2020-12) chính thức cho nguồn trang CSS-grid, ghi lại hợp đồng cấu trúc cho mọi node trong trang.
- Sáu tool page-draft mới (`start_page_draft`, `add_draft_section`, `get_page_draft`, `list_page_drafts`, `commit_page_draft`, `clear_page_draft`) cho phép xây dựng trang lớn từng phần vào bộ đệm cục bộ (Redis khi `REDIS_URL` hoặc `WEBCAKE_REDIS_URL` được thiết lập, ngược lại dùng bộ nhớ) rồi commit lên backend theo từng bước có thể tiếp tục, tránh timeout 15 giây.

### Changed
- `create_site` nay tự động xóa các sản phẩm mẫu, danh mục không mặc định và bài viết được tạo sẵn khi tạo site mới để site bắt đầu trống và đúng theme; tắt tính năng này bằng `keep_seed:true`, và kết quả trả về báo cáo `seed_cleared` kèm số lượng đã xóa.
- `get_build_guide` được viết lại với phần "DESIGN SYSTEM" bao gồm palette, thang kiểu chữ, lưới khoảng cách 8px, quy tắc tương phản (nút CTA phải dùng `var(--color_24)` với nhãn trắng; `var(--color_20)` quá nhạt để hiển thị chữ trắng trên mọi theme), quy tắc ảnh hero (dùng phần tử hình ảnh full-width thực sự, không dùng thuộc tính CSS `background` viết tắt), và yêu cầu ảnh sản phẩm (ảnh cấp sản phẩm, không phải ảnh chỉ ở cấp biến thể).
- `new_element`, `new_section`, `new_row` và `build_page` nay nhận thêm tùy chọn `responsive` với các ghi đè `style`/`config` thưa thớt theo từng breakpoint, cascade theo dạng thác nước (bp1→bp4) sao cho mỗi breakpoint nhỏ hơn kế thừa từ breakpoint lớn hơn đã được tính và chỉ áp dụng thêm phần khác biệt của mình.

### Fixed
- `publish_site` nay gửi toàn bộ các trang đã lưu (gồm `source`, `id`, `type`, `slug`, `is_homepage` và `settings`) cùng map `changes` đến endpoint publish, để storefront thực sự được công khai thay vì ở lại trạng thái lỗi "chưa có giao diện".
- `publish_site` nay đính kèm `domain` trực tiếp của site vào body của yêu cầu publish, ngăn các site được công khai bị hết hạn tại URL xem trước thay vì phân giải sang domain chính thức.
- Page schema dùng bởi `validate_page` và `get_page_schema` nay chấp nhận `runtime.specials` và nới lỏng kiểm tra `heightUnit` để khớp với hình dạng node thực tế từ factory.

## [1.31.5] - 2026-06-26

### Added
- Định nghĩa cột được chấp nhận bởi `create_collection` và `update_collection_columns` nay hỗ trợ thêm năm trường tùy chọn mới: `note` (ghi chú/mô tả cho cột), `default` (giá trị mặc định), `reference` (tên bảng hoặc thực thể hệ thống được tham chiếu, dành cho cột kiểu `reference`), `reference_type` (`"system"` hoặc `"collection"`), và `date_default_type` (`"empty"`, `"added"`, hoặc `"specific"` cho cột kiểu `date`/`naive_datetime`).

### Fixed
- Trường `type` trong định nghĩa cột của `create_collection` và `update_collection_columns` nay liệt kê đầy đủ 20 kiểu được hỗ trợ bởi trình chỉnh sửa (`text`, `rich_text`, `url`, `integer`, `float`, `decimal`, `boolean`, `reference`, `color`, `image`, `media_gallery`, `video`, `audio`, `document`, `date`, `naive_datetime`, `time`, `address`, `object`, `array`) thay vì tập hợp 9 kiểu cũ vốn bao gồm các alias nội bộ của backend (`string`, `binary_id`, `map`).
- MCP server nay báo cáo version từ `package.json` tại thời điểm chạy thay vì chuỗi cứng lỗi thời `"1.0.0"`.

## [1.31.4] - 2026-06-26

### Added
- Hướng dẫn trả về bởi `get_http_function` và `get_site_custom_code` nay bổ sung phần "Custom data TABLES (collections)" đã được xác minh thực tế, ghi lại toàn bộ quy trình: tạo bảng và các cột với `create_collection` và `update_collection_columns`, đọc trực tiếp với `query_collection_records`, và ghi từ HTTP function qua webcake-data SDK (`db.model(table).create`, `updateOne`, `deleteMany`, `find`); phần này ghi rõ rằng việc ghi bản ghi không có API dashboard trực tiếp và phải triển khai qua `update_http_function` rồi gọi qua `run_function`, đồng thời lưu ý rằng `debug_function` yêu cầu function phải được deploy trước.

## [1.31.3] - 2026-06-26

### Added
- Tool mới `update_collection_columns` đọc schema hiện tại của collection rồi PATCH lại với các cột hệ thống cộng các cột tùy chỉnh được cung cấp, cho phép quản lý cột an toàn mà không vô tình xóa các trường đã có.
- Tool mới `delete_collection` xóa vĩnh viễn một collection (bảng) cùng toàn bộ dữ liệu của nó theo `collection_id`.

### Changed
- `create_collection` nay nhận thêm tham số `table_name` tùy chọn (dạng snake_case, phân biệt với `name` hiển thị) và mảng `columns` chứa định nghĩa các trường tùy chỉnh; tool tạo bảng trắng trước, sau đó áp dụng các cột trong lệnh PATCH riêng biệt, khớp với flow backend đã được xác minh thực tế.
- Mô tả của `create_collection` nay ghi rõ rằng việc ghi bản ghi phải thực hiện qua HTTP function dùng webcake-data SDK (`db.model(table).create({...})`), vì không có API chèn bản ghi trực tiếp từ dashboard; `get_http_function` được nêu làm tài liệu tham khảo.

### Fixed
- `create_collection` trước đây gửi mảng `schema` trong body tạo bảng, dẫn đến lỗi 500 từ backend; các cột tùy chỉnh nay được thêm qua lệnh PATCH riêng sau khi bảng đã được tạo.

### Removed
- `insert_collection_record`, `update_collection_record` và `delete_collection_record` bị xóa vì endpoint ghi bản ghi của dashboard luôn trả về 422 cho mọi payload; việc ghi bản ghi phải thực hiện qua HTTP function dùng webcake-data SDK.

## [1.31.2] - 2026-06-26

### Changed
- `HTTP_FUNCTION_GUIDE` được nhúng trong `get_http_function` và `get_site_custom_code` nay bổ sung phần "Common patterns" với các recipe đã được kiểm chứng trong production: find-or-create, upsert kèm đọc lại kết quả với `{ new: true }`, count-then-denormalize, ghi đa bảng theo thứ tự kèm dòng audit/history, soft delete qua trường status, các helper id tham chiếu (`toId`/`toNumber`), enum trạng thái dạng số nguyên, và quy ước auth-guard + `try/catch { mess }`.
- Phần module `@webcake/*` trong cùng guide nay ghi rõ rằng các module này chạy bên trong sandbox hàm (xác thực qua `global.token`) và do đó có thể truy cập các endpoint `/cms_function` mà dashboard JWT không thể; tài liệu `@webcake/customer` nay liệt kê các trường của đối tượng trả về (`id`, `name`, `avatar`, `email`, `phone_number`), quy tắc luôn kiểm tra `customer?.id`, và helper tra cứu theo mọi định danh (code → điện thoại → email → id); mục `addBonus` của `@webcake/promotion` nay bổ sung ví dụ gọi hàm cụ thể.

## [1.31.1] - 2026-06-26

### Fixed
- Tài liệu tham chiếu SDK `webcake-data` được nhúng trong `get_http_function` và `get_site_custom_code` nay ghi lại đúng API kiểu Mongoose-document: bộ lọc là đối tượng MongoDB-style thuần túy (ví dụ `{ status: { $in: [0, 1, 2] } }`) thay vì pattern QueryBuilder `.where().gte()`; chuỗi chain có thể `await` trực tiếp mà không cần `.exec()`; `.select()` nhận mảng tên trường; `.populate({ field, select:[...] })` giải phân giải trường tham chiếu thành đối tượng liên kết; API ghi nhận `findOneAndUpdate(filter, update, { new: true })`, `updateOne`, `updateMany` và `deleteMany`; và ví dụ được viết lại theo pattern production thực tế với `db` và các model khai báo ở đầu module, `request.customer?.id` để xác thực, `request.params` cho tham số đầu vào, và `{ mess: "OK", ...data }` là quy ước trả về.

## [1.31.0] - 2026-06-26

### Added
- Tool mới `create_collection` tạo bảng dữ liệu tùy chỉnh bằng cách nhận tham số `name` và mảng `schema` chứa định nghĩa các trường (với các kiểu dữ liệu như `string`, `integer`, `naive_datetime`, `map`, v.v.); backend tự động thêm các trường `id`, `inserted_at` và `updated_at`.
- Tool mới `insert_collection_record` chèn một bản ghi vào collection bằng cách nhận `table_name` và đối tượng `record` chứa các cặp field-value khớp với schema của bảng.
- Tool mới `update_collection_record` cập nhật bản ghi trong collection theo `record_id`, chỉ cần truyền các trường đã thay đổi trong `record`.
- Tool mới `delete_collection_record` xóa bản ghi khỏi collection theo `record_id`.

### Changed
- `query_collection_records` nay nhận thêm tham số `where` tùy chọn là đối tượng bộ lọc (ví dụ: `{ status: "active" }`) và tên trường `order_by`, cho phép lọc và sắp xếp dữ liệu collection phía server.

### Fixed
- `query_collection_records` trước đây luôn trả về lỗi 401 vì endpoint records của collection yêu cầu header `x-cms-api-key` bổ sung ngoài dashboard JWT thông thường; API client nay tự động lấy và cache key đó rồi gửi kèm trong mọi request liên quan đến dữ liệu collection.

## [1.30.0] - 2026-06-26

### Added
- Tool mới `list_customers` duyệt hoặc tìm kiếm danh sách khách hàng của site; nhận các tham số `page`, `limit` và `term` (từ khóa tên/điện thoại/email) và trả về thông tin gọn gàng gồm `name`, `phone_number`, `email`, `order_count`, `succeed_order_count`, `purchased_amount`, `reward_point`, `tags` và `last_order_at` cùng tổng số `total`; bổ sung cho tool `find_customer` vốn chỉ tra cứu chính xác theo id/điện thoại/email.

## [1.29.0] - 2026-06-26

### Added
- `scaffold_global_sections` nay nhận thêm tham số `logo` (URL hình ảnh được host) để hiển thị phần tử `image` trong header thay vì node text tên thương hiệu.
- `scaffold_global_sections` nay nhận thêm tham số `account` (mặc định `false`) để thêm `member-bar` (liên kết đăng nhập/đăng ký) vào khu vực action bên phải của header, dành cho các site có cổng thành viên.
- `scaffold_global_sections` nay nhận thêm tham số `language` (mặc định `false`) để thêm `language-menu` vào khu vực action bên phải của header, dành cho các site đa ngôn ngữ.

### Changed
- Header được tạo bởi `scaffold_global_sections` nay mặc định bao gồm ô `input-search` tìm kiếm của storefront (điều chỉnh qua tham số `search` mới, mặc định `true`), khớp với bố cục thấy trong các template production thực tế; khu vực action bên phải được xây dựng động để độ rộng cột grid tự điều chỉnh theo bất kỳ tổ hợp nào trong số search, account, language, cart và CTA được bật.

## [1.28.0] - 2026-06-26

### Added
- Tool mới `scaffold_popup` xây dựng và lưu một popup newsletter/promo được thiết kế sẵn (tiêu đề + phụ đề + form đăng ký email + nút đóng, dạng modal căn giữa) dưới dạng global source `popup` chỉ trong một lần gọi; hỗ trợ các tham số `headline`, `subtext`, `cta_label`, `delay_seconds` và ghi đè `palette`, tự động lấy màu nhấn từ theme đang kích hoạt của site, và hỗ trợ `dry_run=true` (mặc định) để xem trước node trước khi lưu.

### Changed
- Phần hướng dẫn popup trong `get_build_guide` được viết lại để tài liệu hóa đúng mô hình thực tế: kích thước và vị trí popup nằm trong `runtime.style` và `runtime.config` (`popupHorizontalPosition`, `popupVerticalPosition`), không phải trong `specials`; trigger tự động mở (`openPopupAction`, `timeOpenPopup`, `page_ids`, `effect`, `timeAnim`) nằm trong `specials`; và flag overlay (`popup_overlay:true`) thuộc về event `open_popup`, không phải trên node popup; phần này nay quảng bá `scaffold_popup` là con đường nhanh được khuyến nghị.

## [1.27.0] - 2026-06-26

### Added
- `build_page` nay nhận thêm đối tượng `seo` (`title`, `description`, `keyword`, `favicon`, `thumbnail`) và ghi vào `page.settings.seo` kèm mirroring Open Graph; hỗ trợ token như `{{name_product}} | {{name_site}}` giúp trang không còn được xuất bản với tiêu đề và mô tả trống.
- `create_page` nay nhận cùng đối tượng `seo` và ghi vào `page.settings.seo` thông qua lệnh gọi `update_page` tiếp theo.

### Changed
- `scaffold_store_pages` nay đọc ma trận màu của theme đang kích hoạt và, với brand seed sáng màu (ví dụ: store màu be), tự động chuyển màu nhấn trang được tạo từ `var(--color_20)` sang `var(--color_24)` để nhãn nút màu trắng vẫn đọc được; các ghi đè `palette` tường minh vẫn được ưu tiên.

### Fixed
- `create_page` nay ánh xạ tham số `type` sang đúng giá trị số của backend (`main`→1, `store`→2, `member`→3, `blog`→4, `custom`→5, `error`→6, `maintain`→7); trước đây chuỗi thô được gửi thẳng lên backend và bị bỏ qua.
- `create_page` nay áp dụng `slug` và `is_homepage` qua lệnh gọi `update_page` tiếp theo, giống với cách `build_page` xử lý; trước đây các trường này được gửi trong body tạo trang và bị backend bỏ qua.

## [1.26.1] - 2026-06-26

### Fixed
- `list_products` nay giải nén đúng kiểu phản hồi `{ products, total_product }` từ API, trả về mảng sản phẩm và tổng chính xác thay vì trả thẳng đối tượng thô.
- `list_orders` nay giải nén đúng kiểu phản hồi `{ orders: { data, total_entries, count_status } }` và hiển thị `count_status` trong kết quả.
- `list_collections` nay giải nén đúng kiểu phản hồi `{ data: { data, total_entries } }` và báo cáo `total_entries` là tổng số collection.
- `get_active_promotions` nay đọc mảng `promotions` từ cấp cao nhất của phản hồi thay vì đường dẫn lồng `res.data.promotions`, khắc phục lỗi luôn trả về danh sách trống.
- `search_promotions` nay định tuyến đến endpoint hoạt động (`/promotion_advance/all`) với bộ lọc phía client cho `type`, `status`, `keyword` và `is_activated`, thay thế endpoint trả 404 trên production.
- Bảng màu trang mặc định không còn dùng `var(--color_00)` (màu trắng) cho văn bản; nay ánh xạ đúng theo ma trận theme site với `var(--color_04)` (đen) cho văn bản và `var(--color_20)` (màu thương hiệu chính) cho màu nhấn, giúp các tiêu đề được tạo bởi `build_page` và `scaffold_store_pages` hiển thị đúng trên nền trắng.
- `createPopup` nay khởi tạo sẵn `runtime.config` (căn giữa theo cả chiều ngang lẫn dọc) và `runtime.style` (rộng 480 px, nền trắng, bo góc 12 px) theo mặc định, giúp các phần tử popup được tạo qua `new_section` hoặc `build_page` hiển thị đúng hình học thay vì thu nhỏ về kích thước bằng 0.

### Changed
- `get_build_guide` nay tài liệu hóa ma trận biến màu 5×5 của theme (`var(--color_RC)`), xác định rõ `var(--color_00)` là màu trắng (chỉ dùng cho nền và nhãn trên nút nhấn, tuyệt đối không dùng cho văn bản thông thường), và khuyến nghị `var(--color_04)` cho văn bản, `var(--color_20)` cho nút, giá và điểm nhấn thương hiệu.

## [1.26.0] - 2026-06-26

### Fixed
- `create_product` nay nhận thêm tham số `short_description` và gửi lên backend dưới dạng `[{description}]` — đúng kiểu mảng mà schema sản phẩm thực tế yêu cầu — giúp thẻ sản phẩm và trang chi tiết gắn kết với `product::short_description` không còn hiển thị trống.
- Tham số `description` của `create_product` nay ghi rõ rằng nó gắn kết với `product::description` trên trang chi tiết, phân biệt với trường `short_description` mới dùng cho binding trên thẻ sản phẩm.

## [1.25.0] - 2026-06-26

### Changed
- `list_elements` nay tài liệu hóa 16 kiểu phần tử trước đây chưa được ghi lại, hoàn thiện độ phủ thuộc tính curated cho toàn bộ 132 kiểu factory: `popup` (modal/overlay với config `trigger`, `effect`, `overlay` và vị trí; được build dưới dạng `global_source` và mở/đóng qua `open_popup`/`close_popup`), `notify` (toast banner, thường được nối với `activeNotify` của `add_to_cart`), `random-number` (widget số ngẫu nhiên tạo hiệu ứng khan hiếm giả), `table` (bảng dữ liệu gắn datagrid với config màu hàng), `rectangle-dataset` (hộp có style gắn dataset), `reward-point`, `referral-code` và `input-product-note` (các trường form tại checkout/giỏ hàng), `lucky-wheel` (minigame quay số marketing), `tee-form` (form thiết kế sản phẩm/in theo yêu cầu), `warehouse` và `warehouse-dataset` (bộ chọn chi nhánh nhận hàng và binding dataset của nó), `calendar` và `calendar-content` (lịch đặt lịch hẹn), `collapse-content` (panel nội dung mở rộng trong accordion), và `question-container` (khung câu hỏi trong form quiz/khảo sát).
- `list_elements` nay tài liệu hóa `favorite-icon` với các key `config.mask` và `config.colorActive`, tên event `add_wishlist_product` / `wishlist_remove_item`, và ghi chú rằng phần tử này dùng cặp với phần tử `wishlist` trên header.

## [1.24.0] - 2026-06-26

### Changed
- `list_elements` nay tài liệu hóa `tabIndex` và `text_animation_type` là các `specials` dùng chung có trên mọi phần tử, bao gồm gắn kết hiển thị/ẩn cho tab-panel và animation xuất hiện của văn bản.
- `list_elements` nay tài liệu hóa `specials` và `config` phong phú hơn cho các phần tử layout: `section` bổ sung config sticky (`stickyPosition`, `stickyTop`, `showShadowWhenSticky`) và các key nền video/pattern; `container` bổ sung config floating/pinned đầy đủ (`fixedPosition`, `fixedRight`, `fixedBottom`, `fixedLeft`, `pinnedPoint`, `unpinnedPoint`) và config thu gọn chiều cao (`initMaxHeight`, `isUseInitMaxHeight`); `line` bổ sung special `type` (`horizontal|vertical`); `rectangle` bổ sung các key config `fixedPosition` và `animation`.
- `list_elements` nay tài liệu hóa `specials` và `config` phong phú hơn cho các phần tử media và nội dung: `video` bổ sung các special `autoplay`, `loop`, `showControl`, `id` cùng `config.ratio`; `video-dataset` bổ sung các special dành cho khóa học (`autoRotateInMobile`, `show_list_video_lesson`, `show_next_video_lesson`); `gallery` bổ sung các special `showNavigation`, `arrowColor`, `autoplay_time` cùng config `image_ratio` và `showPaginate`; `carousel` bổ sung đầy đủ specials autoplay, danh sách slide và phân trang cùng config; `swiper` bổ sung specials autoplay, phân trang và chuyển cảnh toàn diện cùng config nav, với ghi chú nay xác định đây là slider hero/banner chính trên trang chủ; `embed` bổ sung special `htmlCode` và `type` (`code|iframe`); `googlemap` bổ sung special `type` và `config.maxHeight`; `countdown` bổ sung bộ specials đầy đủ về thời gian đếm ngược, reset theo ngày, khuyến mãi và điều khiển hiển thị cùng config nền chữ số; `breadcrumb` bổ sung `config.hoverColor`; `text-dataset` bổ sung special `tag` và `config.hover_color`.
- `list_elements` nay tài liệu hóa `specials` và `config` phong phú hơn cho các phần tử thương mại: `grid-product` bổ sung các special điều khiển thẻ sản phẩm (`show_button`, `show_button_on_hover`, `textQuickBtn`, `action_add_to_cart`, `show_total_sold`, `show_wholesale_price`, `show_divider`, `barValue`, `saleInfoDisplayText`, `saleInfoSoldoutText`, `disable_filter`, `disable_search`, `promotion_id`, `action_product_card`) và config kiểu thẻ (`image_border_radius`, `cardBackground`, các key ribbon, `paginationColor`); `slider-product` bổ sung bộ specials đầy đủ tương tự `grid-product` cộng thêm các key slider (`autoplay`, `autoplay_time`, `autoplay_step`, `show_navigation`, `arrow_icon`); `product-gallery` bổ sung specials `show_ribbon`, `zoom_type`, `autoplay_video`, `infinity` và config thumbnail đầy đủ (`thumbnailPosition`, `thumbnailWidth`, `thumbnailHeight`, `scrollDirection`); `cart-icon` và `wishlist` bổ sung config font-weight và màu nền badge; `quantity-input` bổ sung specials `showLeftBtn`, `min`, `max` và config kiểu từng nút; `attr` bổ sung special `tooltip` và config kiểu dáng swatch; `payment` bổ sung specials cho danh sách phương thức (`options`), `icon_color`, `runNow` và `config.activeColor`; `order-history` bổ sung đầy đủ specials phân trang, nhãn, filter mặc định và đếm ngược hủy đơn tự động cùng config hiển thị; `coupon` bổ sung specials trường form (`label`, `placeholder`, `required`, `auto_fill_coupon`) và config trường; `promotions` và `promotions-short` bổ sung `displayPromotions` và config layout; `grid-category` và `slider-category` bổ sung specials `showCategories` và config kiểu hình/thẻ; `post-list` và `slider-post` bổ sung specials phân trang, chế độ nguồn, layout và tag ngữ nghĩa; `tags` bổ sung specials `auto_category_type`, `auto_option`, `use_filter_or` và `keyword_suggestions`.

## [1.23.0] - 2026-06-25

### Added
- `get_build_guide` nay bổ sung công thức filter trang danh mục, giải thích cách các widget lọc trong sidebar (`checkbox-group`, `color-group`, `tags`, `two-point-range`, `radio-group`, sort `dropdown`) kết nối với `grid-product` thông qua `specials.filter_elements` và `specials.sync_tab` để truy vấn lại lưới sản phẩm khi người dùng chọn một tùy chọn.

### Changed
- `list_elements` nay tài liệu hóa bộ config kiểu dáng đầu vào dùng chung (`backgroundInput`, `placeholderColor`, `labelColor`, `textPadding`, `optionBorderColor`, `optionBorderWidth`, `optionBorderStyle`, `optionBorderRadius`) trên toàn bộ các kiểu trường đầu vào (`input`, `email`, `phone-number`, `text-area`, `password`, `select`, `checkbox`, `radio`, `address`, `otp-input`, `identity` và các kiểu khác), thay thế phạm vi tài liệu từng phần trước đây.
- `list_elements` nay tài liệu hóa `specials` phong phú hơn cho các trường đầu vào của form: `password`/`retype-password`/`current-password` bổ sung `showHidePassword`; `select` bổ sung `isRetrieve`; `checkbox` và `radio` bổ sung `options`, `defaultValue` và `icon_color`; `address` bổ sung `useNewAddress`, `isColumn` và các key placeholder tỉnh/huyện/xã; `postal-code` bổ sung regex và key số ký tự; `country` bổ sung `countries[]` và `defaultValue`; `input-date` bổ sung `field_connect_pos`; `otp-input` bổ sung `time_otp`; `rating-input` bổ sung SVG icon ngôi sao và specials màu sắc; `input-search` bổ sung search-modal, phạm vi tìm kiếm và cấu hình icon đầy đủ.
- `list_elements` nay tài liệu hóa các specials filter trang danh mục (`filter_elements`, `sync_tab`, `count`, `use_button_filter`) trên `checkbox-group`, `radio-group`, `dropdown`, `color-group`, `two-point-range` và `tags`, chú thích rõ vai trò của mỗi widget trong việc điều khiển `grid-product`.
- `list_elements` nay tài liệu hóa 15 kiểu phần tử trước đây chưa được ghi lại: `search-form`, `search-droppable`, `two-point-range` (bộ lọc khoảng giá dạng slider), `color-group` (bộ lọc màu sắc dạng swatch), `tags` (bộ lọc dạng chip), `auto-number` (animation đếm số), `agency` (danh sách chi nhánh store-locator), `user-point-log` (lịch sử điểm thưởng), `empty-product-layout`, `cart-items-empty`, `cart-droppable` (mini-cart drawer), `lesson-sidebar`, `lesson-items`, `next-lesson-droppable` và `list-lesson-droppable` (ứng dụng khóa học).
- `list_elements` nay tài liệu hóa `form` với ba giá trị `specials.type` bổ sung (`customer_data`, `reset_password`, `forgot_password`), `multiForms`/`formParent` cho các order form phân tách, `tabIndex` để gắn với panel tài khoản và `autoGetInfoCustomer`.
- `list_elements` nay tài liệu hóa đầy đủ hơn các phần tử điều hướng: `menu` bổ sung cấu hình icon-mode (`shapeType`, `url`, `mask`), `isPostList` và các key style hover/active; `menu-item` bổ sung `linkBlogCategory`, `linkCategoryTarget`, `link` tùy chỉnh và `isSync`; `submenu` và `menu-droppable` bổ sung cấu hình animation (`effect`, `timeAnim`); `member-bar` bổ sung nhãn login/signup, id popup (`login_popup`, `register_popup`) và cấu hình bố cục avatar; `member-dropdown` bổ sung `dropdown_position`; `language-menu` bổ sung `show_flag`, display `type` và cấu hình màu sắc đầy đủ.
- `list_elements` nay tài liệu hóa `tabs` với mảng định nghĩa `tabs[]`, `navMode`, `showNav`, `showBullet`, `showDivider` trong specials và `navPosition`/`alignNav`/`nav_display_style` trong config; `switch` bổ sung `defaultValue`, `backgroundSlider`, `colorRound` và `colorSlider`.

## [1.22.0] - 2026-06-25

### Added
- `list_bindings` nay trả về map `meta_keys` tài liệu hóa các combine-key liên kết dữ liệu được khai thác từ 34 template production — `name_style`, `attr_id`, `prefix_content`, `separator`, `value` (hiển thị tính toán từ hai nguồn), `number_of_line_title` và các key khác — kiểm soát cách một trường liên kết được hiển thị hoặc kết hợp bên trong một phần tử.
- Ba dataset liên kết mới: `agency` (thông tin chi nhánh store-locator: `name`, `phone_number`, `address`, `time`), `blog` (tiêu đề danh mục blog trên trang danh sách) và `search_result` (truy vấn tìm kiếm và sản phẩm khớp trên trang tìm kiếm).
- Dataset `product` nay bổ sung `discount_price_to_original_price` và tám trường course/LMS: `total_course`, `total_course_learning`, `course_member_quantity`, `course_total_time`, `course_video_quantity`, `lesson_name`, `lesson_description` và `video_lesson`.
- Dataset `cart_item` nay bổ sung `cart_surcharge_fee`, `discount_percent`, `discount_reward_point` và `total_price_all_promotions`.
- Dataset `order` nay bổ sung `order_promotion_coupon`; dataset `customer` nay bổ sung `succeed_order_count`.
- 21 event action trước đây bị `validate_page` gắn cờ là unknown nay đã được nhận diện: `search`, `open_quick_view`, `back_to_menu_parent`, `toggle_group`, `add_wishlist_product`, `wishlist_remove_item`, `close_search`, `close_cart_item`, `edit_cart_item`, `change_column_grid_prd`, `open_product_page`, `set_address_default`, `copy_promotion`, `use_reward_point`, `transform_x`, `transform_y`, `cursor`, `lightbox`, `change_avatar` và `open_preview_product_gallery`; số lượng event action được hỗ trợ tăng từ 37 lên 58.
- `get_build_guide` nay bổ sung mục "Composition recipes" mô tả các repeater tự render (`grid-product`, `slider-product`, `post-list`) so với các hàng dataset-cell được ghép thủ công (`cart-items`, `order-items`, `layout-dataset`, `promotions`), và pattern header dual-menu chuẩn (desktop `menu` nằm ngang + mobile `menu` dạng hamburger/collapse kèm `cart-icon`, `input-search`, `member-bar` và `language-menu`).

### Changed
- `list_elements` nay tài liệu hóa thêm hai giá trị `type` của `menu` — `collapse` và `grid` — và phần ghi chú mô tả pattern header dual-menu (hai phần tử `menu` riêng biệt cho desktop và mobile) phổ biến trong các template production thực tế.
- `open_popup`, `open_page`, `add_to_cart` và các hover action (`change_background`, `change_text_color`, `change_border_color`, `scale`) nay cung cấp thêm các trường optional (`apply_element`, `cursor`, `el_target_id`, `open_page_id`, `open_popup_id`, v.v.) được khai thác từ cách dùng trong template thực tế.
- Tài liệu binding trong `get_build_guide` nay bao gồm các combine-key (`name_style`, `prefix_content`, `value` cho node tính toán từ hai nguồn, `number_of_line_title`, `attr_id`) và hướng người dùng đến `list_bindings → meta_keys` để xem đầy đủ.

## [1.21.0] - 2026-06-25

### Changed
- Factory `grid-product` nay sử dụng các giá trị mặc định trung lập đa ngành (`image_ratio:"1/1"`, `gap_column`/`gap_row` 24, `products_per_load` 12) thay vì các giá trị trước đây vốn dành riêng cho ngành thời trang (`image_ratio:"4/5"`, gap 30/15, `products_per_load` 36, font size cố định 18 px); các caller của `build_page` và `new_section` cần chủ động đặt `image_ratio`, số cột và kích thước font phù hợp với thương hiệu mục tiêu.
- Factory `quantity-input` nay mặc định `specials.spinner:"hide-spin"`, khớp với pattern phổ quát được tìm thấy trong toàn bộ năm template production đã khảo sát; caller có thể ghi đè qua `opts.specials`.
- `list_elements` nay trả về tài liệu phong phú hơn cho `grid-product`, bao gồm toàn bộ các trường `specials` (`category_id`, `show_rating`, `load_rating`, `show_ribbon`, `load_brand`, `load_category`, `on_hover`, `randomDisplay`, `typeLinkCategory`, `plugins`) và các key màu sắc `config` bổ sung (`productNameColor`, `productNameHover`, `productPriceColor`, `productOriginalPriceColor`), kèm ghi chú rằng `image_ratio`, số cột và khoảng cách phụ thuộc vào ngành hàng.
- `list_elements` nay trả về tài liệu đầy đủ cho `product-gallery` (`specials.showNavigation`, `specials.on_hover`, `config.sizeThumbnail`, `config.image_ratio`), `quantity-input` (`specials.spinner`, `specials.showRightBtn`, `config.textColor`) và `attr` (bộ chọn biến thể — `specials.attrName`, `specials.autoAttrName`, `specials.attrPrimary`, `specials.layout`, `specials.defaultSelected`, `config.borderColorHover`).
- Mục PRODUCT GRID trong `get_build_guide` nay nêu rõ rằng cấu hình `grid-product` phụ thuộc vào ngành hàng (đã khảo sát thời trang/trẻ em/mỹ phẩm/thực phẩm/điện tử), tài liệu hóa dải giá trị có thể chỉnh cho `image_ratio` (4/5 thời trang, 2/3 trẻ em, 3/4 thực phẩm, 1/1 dạng vuông), `columns` (1–6) và `gap` (8–40), đồng thời bổ sung hướng dẫn sử dụng `attr (attrName:"auto")` cho bộ chọn biến thể và ghi nhận rằng `quantity-input` mặc định `spinner:"hide-spin"`.

## [1.20.0] - 2026-06-25

### Changed
- Header được tạo bởi `scaffold_global_sections` nay sử dụng phần tử `menu` với các phần tử con `menu-item` cho các liên kết điều hướng, khớp với cấu trúc template production thực tế; điều hướng của mỗi mục được nối qua `specials` (`linkType`, `linkPage`, `pageId` cho trang; `linkType:"custom"` + `link` cho URL) thay vì `events`, giúp các liên kết điều hướng hiển thị và hoạt động đúng trên storefront thực.

## [1.19.1] - 2026-06-25

### Fixed
- `create_site_from_template` nay tự động tạo slug an toàn cho URL từ tên site khi không có slug nào được cung cấp, khắc phục lỗi 400 mà backend trả về khi thiếu `slug`.
- Factory `grid-product` nay hợp nhất `opts.config` và `opts.specials` do caller cung cấp vào các giá trị mặc định thay vì bỏ qua chúng, giúp các caller `build_page` và `new_section` có thể ghi đè bất kỳ trường nào trên card.

### Changed
- Các factory phần tử builder cho `grid-product`, `cart-icon` và `product-gallery` nay đi kèm các giá trị mặc định thực từ designer template production (`image_ratio` `4/5`, `products_per_load` 36, `gap_column` 30 / `gap_row` 15, giá in đậm, bật `show_original_price` / `show_discount_on_price`, SVG túi mặc định cho `cart-icon`, kích thước thumbnail cho `product-gallery`), giúp các trang được tạo bởi `build_page` và `new_section` đạt chất lượng template production mà không cần cấu hình thêm.
- Template trang checkout do `scaffold_store_pages` tạo ra nay dùng các config key thực của `form_order` (`backgroundInput`, `placeholderColor`, `labelColor`, `borderColor`, `borderRadius`), bổ sung trường email và thêm success event để chuyển hướng sang trang Thank-you.
- `get_build_guide` nay tài liệu hóa đúng các config key của `grid-product` (thay thế các key không tồn tại `cardBorderRadius` / `cardBoxShadow`), pattern điều hướng qua SPECIALS của `menu-item` (thay vì `events` trên các phần tử thông thường) và công thức success-redirect cho form.
- `list_elements` nay trả về tài liệu phong phú hơn cho `grid-product`, `cart-icon`, `menu`, `menu-item`, `form`, `cart-items` và `order-items`, với các config key thực và ghi chú hành vi được khai thác từ template production.

## [1.19.0] - 2026-06-25

### Added
- Tool mới `scaffold_global_sections` tạo Header và Footer toàn cục đã thiết kế sẵn trong một lần gọi — logo, liên kết điều hướng, icon giỏ hàng, nút CTA và footer có thương hiệu kèm thông tin liên hệ và cột liên kết — rồi nhúng cả hai vào mọi trang trên site; tự động bỏ qua slot đã có global section (truyền `force=true` để ghi đè), hỗ trợ `dry_run=true` (mặc định) để xem trước các trang bị ảnh hưởng trước khi lưu.
- `scaffold_store_pages` nay chấp nhận tham số `style` (`"rich"` mặc định hoặc `"minimal"`) và tuỳ chọn `palette`; `style:"rich"` tạo ra trang đã thiết kế đầy đủ và nhận biết bảng màu cho mọi loại trang cửa hàng — banner + breadcrumb + lưới sản phẩm có style (Danh mục), bố cục hai cột gallery/thông tin với giá, số lượng, thêm vào giỏ, trust badge và sản phẩm liên quan (Chi tiết sản phẩm), bố cục hai cột cho giỏ hàng và thanh toán (Cart/Checkout), và trang cảm ơn căn giữa (Thank-you) — với điều hướng được tự động nối giữa các trang (add-to-cart→cart, cart→checkout, thank-you→home).

### Changed
- `get_build_guide` nay mô tả quy trình build thông minh đã cập nhật: `scaffold_store_pages` mặc định tạo trang thiết kế đầy đủ và `scaffold_global_sections` bổ sung chrome Header/Footer đã thiết kế trong một lần gọi; `style:"minimal"` được tài liệu hoá là tuỳ chọn opt-out để tự build thủ công.
- `recommended_flow` trong `get_intake_guide` nay tham chiếu `scaffold_store_pages (style:"rich")` và `scaffold_global_sections` trong trình tự build site được khuyến nghị.

### Fixed
- `list_products` không còn trả về lỗi 400 khi gọi mà không truyền rõ tham số `page` hoặc `limit`; tool nay mặc định `page` là 1 và `limit` là 50, đồng thời loại bỏ các query key undefined hoặc rỗng trước khi gửi request.

## [1.18.1] - 2026-06-25

### Changed
- `get_build_guide` nay bổ sung ba mục mới: "Build the WHOLE storefront" — công thức từng trang để nâng cấp danh mục, trang chi tiết sản phẩm, giỏ hàng, checkout và trang cảm ơn lên cùng tiêu chuẩn thiết kế với trang chủ; "Global Header & Footer" — hướng dẫn quy trình `create_global_section` (type `"header"`/`"footer"`, quy tắc thứ tự — tạo nội dung trang trước, tạo global sau — và cách re-embed sau khi `update_page_source`/`build_page` ghi đè); và "Popups" — quy trình đầy đủ từ việc build popup bằng `new_element("popup")` và `specials`, lưu qua `create_global_source` với `component:"popup"`, đến kích hoạt bằng event `open_popup`/`close_popup`.
- Server instructions nay hướng dẫn agent build toàn bộ site (không chỉ trang chủ), dùng `create_global_section` để tạo header và footer nhất quán trên mọi trang, và xây dựng newsletter hoặc ưu đãi khuyến mãi dưới dạng popup global source thay vì section inline — trỏ đến `get_build_guide` để xem công thức từng trang và chi tiết quy trình; `scaffold_store_pages` cũng được bổ sung thông báo trong mô tả tool rằng các trang được tạo ra chỉ là bản khởi điểm tối giản (heading + binding element) cần được hoàn thiện và bổ sung global header/footer trước khi coi site là hoàn chỉnh.

## [1.18.0] - 2026-06-25

### Added
- Tool mới `get_intake_guide` trả về bảng câu hỏi từng bước và quy trình build được khuyến nghị (create_site → sản phẩm → build_page → global sections → publish_site) để sử dụng trước khi bắt đầu tạo một site hoặc trang mới; server instructions nay hướng dẫn agent gọi tool này, thu thập brief, tóm tắt lại kế hoạch và chờ xác nhận trước khi bắt đầu build.

### Fixed
- `publish_site` nay tự động gọi routine `rebuildSiteCss` mới trước khi xuất bản, phát lại pipeline `/save` của builder để tái tạo CSS đã biên dịch cho mọi trang; trước đây các site chỉ được chỉnh sửa qua MCP sẽ được publish với CSS cũ hoặc trống, khiến storefront hiển thị thiếu style.
- `stackChildren` và `rowChildren` nay gán `constraintX: ["left","right"]` (stretch) cho các loại component chiếm toàn chiều rộng (`grid-product`, `slider-product`, `cart-items`, `order-items`, `post-list`, `grid-category`, `grid-blog`, `form` và các repeater liên quan) thay vì mặc định `["centerLeft"]` (center), giúp lưới sản phẩm và các repeater không còn bị thu gọn xuống một cột trên storefront.
- `create_product` nay luôn gửi `product_attributes: []` trong body request ngay cả với sản phẩm không có thuộc tính, tránh lỗi 500 trên endpoint product-attributes của storefront đối với sản phẩm không có attribute.

## [1.17.1] - 2026-06-25

### Changed
- `get_http_function` và `get_site_custom_code` nay bổ sung mục "File / media uploads" vào hướng dẫn HTTP function nhúng sẵn, tài liệu hóa ba cách tải file từ bên trong một function để nhận về CDN URL cố định: tự động inject URL cho file POST dạng multipart/form-data, `@webcake/media` `upload()` để rehost một URL từ xa hoặc tải lên bytes base64, và gọi trực tiếp admin API.

## [1.17.0] - 2026-06-24

### Added
- Tool mới `new_row` tạo một container đa cột responsive với các phần tử con được đặt nằm ngang cạnh nhau (từ trái sang phải); hàng tự động thu gọn xuống 2 cột trên tablet và 1 cột trên mobile, có thể tinh chỉnh qua `column_gap`, `row_gap`, `col_widths` và `collapse`.
- Spec phần tử con truyền vào `new_section` và `build_page` nay chấp nhận trường `layout`; đặt `layout:"row"` trên một container spec để các phần tử con nằm ngang thay vì xếp chồng dọc, với các tùy chọn `columnGap`, `rowGap`, `colWidths` và `collapse` để kiểm soát responsive chi tiết.

### Changed
- `get_build_guide` nay bổ sung mục "Multi-column rows" hướng dẫn cách dùng tool `new_row` và pattern `layout:"row"` trên container spec, kèm ví dụ thực tế cho thẻ tính năng, ô danh mục, cột footer và bố cục hero hai cột.

## [1.16.0] - 2026-06-24

### Added
- Tool mới `uninstall_app`, `update_app` và `update_app_review` hoàn thiện vòng đời ứng dụng: gỡ cài đặt theo subscription id, cập nhật config/status của app, và cập nhật `shop_info` cùng cài đặt auto-approve riêng cho app đánh giá sản phẩm.
- Tool mới cho đánh giá sản phẩm: `list_reviews`, `get_review`, `get_review_products`, `create_or_update_review` (tạo đánh giá mới, chỉnh sửa đánh giá có sẵn hoặc đăng phản hồi của shop qua `is_shop: true`), `moderate_reviews` (phê duyệt hoặc ẩn hàng loạt bằng `permission`) và `remove_reviews`.
- Tool mới cho đặt lịch hẹn, bao gồm lịch booking (`list_appointment_calendars`, `create_appointment_calendar`, `update_appointment_calendar`, `delete_appointment_calendars`, `duplicate_appointment_calendars`), lịch hẹn đã đặt (`list_appointments`), địa điểm (`list_appointment_addresses`, `create_appointment_address`, `update_appointment_address`, `delete_appointment_addresses`), loại dịch vụ (`list_appointment_classifies`, `create_appointment_classify`, `update_appointment_classify`, `delete_appointment_classifies`) và nhân viên phụ trách (`list_appointment_employees`, `create_appointment_employee`, `update_appointment_employee`, `delete_appointment_employees`).
- Tool mới cho affiliate: `get_affiliate_programs`, `get_affiliate_statistic`, `list_affiliate_products`, `list_affiliate_orders`, `list_affiliate_accounts`, `list_affiliate_payouts`, `update_affiliate_order_program`, `update_affiliate_product_program`, `upsert_affiliate_product`, `delete_affiliate_products`, `update_affiliate_payout_status`, `delete_affiliate_accounts` và `update_affiliate_account`.
- Tool mới cho danh mục mở rộng: nhãn hiệu (`list_product_brands`, `upsert_product_brand`), nhà cung cấp (`list_product_suppliers`, `upsert_product_supplier`), tag sản phẩm (`list_product_tags`, `upsert_product_tag`), ribbon/nhãn sale (`list_ribbons`, `upsert_ribbon`), chất liệu (`list_materials`, `upsert_material`), chi tiết biến thể (`get_variation`), đơn vị đo lường (`get_product_measurement`, `update_product_measurement`), chặn số điện thoại (`list_blocked_phones`, `block_phone_customers`, `unblock_all_phone_customers`), cấu hình giá liên hệ (`get_price_contact`, `update_price_contact`) và lấy thông tin một danh mục (`get_category`).
- Tool mới cho cấu hình site: tên miền tùy chỉnh (`list_domains`, `add_domain`, `update_domain`, `verify_domain`, `delete_domain`, `check_domain`), redirect SEO 301 (`list_redirect_urls`, `create_redirect_url`, `update_redirect_url`, `delete_redirect_urls`), cấu hình vận chuyển (`get_shipping`, `update_shipping`), UTM links (`list_site_utms`, `create_site_utm`, `update_site_utm`, `delete_site_utms`), nhật ký hoạt động (`list_entity_logs`), bộ lọc bảng đã lưu (`list_saved_filters`, `create_saved_filter`, `update_saved_filter`, `delete_saved_filter`), cài đặt chung và định danh site (`update_site_settings`, `rename_site`, `update_site_slug`), font chữ (`list_fonts`, `remove_font`, `list_font_groups`, `create_font_group`, `remove_font_group`), và API key / lịch sử xuất bản (`list_api_keys`, `list_publish_histories`).
- Tool mới cho marketing và CRM: mẫu email giao dịch (`get_email_templates`, `save_email_templates`), liên hệ từ form (`list_contacts`, `create_contact`, `delete_contacts`), người đăng ký newsletter (`list_subscribers`, `create_subscriber`, `delete_subscribers`), tag khách hàng (`list_customer_tags`, `upsert_customer_tag`, `assign_customer_tags`), thành viên nhóm (`list_employees`, `invite_employee`, `update_employee_permissions`, `delete_employees`), lời mời vào site (`list_invitations`, `accept_invitation`, `refuse_invitation`), ảnh chụp phân tích (`get_insight_today`, `get_insight`) và thông báo tài khoản (`list_notifications`, `mark_notification_read`).
- Tool mới cho đa ngôn ngữ: `add_site_languages` (đặt danh sách đầy đủ các ngôn ngữ được kích hoạt), `set_default_language`, `list_translations` và `save_translations` (hỗ trợ tất cả loại tài nguyên: product, combo_product, product_attribute, category, ribbon, article, article_category, promotion, page_name, site, notification) và `auto_translate` (dịch tự động một đối tượng JSON key→text giữa hai mã ngôn ngữ).
- Tool mới cho thư viện media và PWA: `list_media_folders`, `list_media_content`, `list_media_all`, `get_media_capacity`, `upload_media_base64` (tải ảnh từ data URI base64 và nhận về CDN URL), `update_media_folder`, `update_media_content`, `empty_media_trash`, `get_pwa` và `update_pwa`.
- Tool mới cho ứng dụng nâng cao: Product Design (`get_device_templates`, `create_products_from_device_templates`), Personal Product Design/PPD (`list_ppd`, `upsert_ppd`, `remove_ppd`, `get_ppd_variation_template`) và Course app (`list_courses`, `get_course`, `create_course`, `update_course`, `delete_course`, `delete_courses`, `get_course_members`).
- Tool mới cho kênh bán hàng: sitemap (`sync_sitemap`, `rebuild_sitemap`), feed sản phẩm cho Google Shopping, Facebook và các kênh khác (`list_partner_feeds`, `create_partner_feed`, `update_partner_feed`, `delete_partner_feeds`, `list_partner_feed_products`, `sync_partner_feed`) và đọc bản ghi Google Merchant (`list_google_merchants`).
- Tool mới `list_tool_groups` liệt kê tất cả 15 nhóm công cụ kèm số lượng tool trong mỗi nhóm và trạng thái tải (native hoặc on-demand).
- Tool mới `search_tools` tìm kiếm tool theo từ khóa tiếng Anh trên toàn bộ danh mục 271 tool, trả về tên, nhóm, mô tả và JSON input schema; hoạt động với cả các nhóm không được tải natively.
- Tool mới `invoke_tool` thực thi bất kỳ WebCake tool nào theo tên chính xác với đối số được xác thực bằng zod, cho phép gọi các nhóm on-demand mà không cần nạp toàn bộ danh mục vào context.

### Changed
- Tool nay tải theo mô hình progressive disclosure: bốn nhóm core (session, page building, store, content, ~123 tool) đăng ký natively khi khởi động; 11 nhóm còn lại (marketing, i18n, media, appointment, affiliate, reviews, site_config, catalog, apps_advanced, channels, automation) là on-demand và được truy cập qua `search_tools` + `invoke_tool`, tránh việc tất cả 271 schema tool tiêu tốn context budget ngay từ đầu.
- Một capability-map index liệt kê từng nhóm tool và trạng thái tải ([loaded] hoặc [on-demand]) được chèn vào system prompt để model luôn biết những miền nào tồn tại và khi nào cần gọi `search_tools`.
- Biến môi trường `WEBCAKE_TOOLS` (cùng với `ServerOptions.tools`, header `x-webcake-tools` hoặc query parameter `?tools=` theo từng request) giờ kiểm soát nhóm nào tải natively; các dạng chấp nhận: `all`, danh sách nhóm ngăn cách bằng dấu phẩy như `core,marketing`, hoặc dạng delta như `+i18n,-store`.

## [1.15.1] - 2026-06-24

### Fixed
- `update_page_element`, `update_page_elements`, `update_global_source_element` và `update_global_source_elements` nay chuẩn hóa mảng `events` và `bindings` khi cập nhật, đảm bảo mỗi entry có `id` và `eventName` hợp lệ; trước đây event được lưu mà không có `eventName` nên storefront renderer không bao giờ kích hoạt chúng.
- Quá trình chuẩn hóa event nay áp dụng `eventName` mặc định đúng theo loại phần tử trên cả hai đường dẫn tạo mới và cập nhật, phản chiếu chính xác hành vi của builder editor: `form→success`, `swiper→tab`, `popup→hide`, `input-search→onenter`, `submit-button→hover`; các loại phần tử khác mặc định theo trigger của action hoặc `click`.
- `normalizeBindings` nay chấp nhận entry dạng chuỗi `"name::field"` và chuyển đổi thành đối tượng binding đầy đủ, tránh trường hợp binding bị bỏ qua khi caller truyền vào theo ký pháp shorthand target.

## [1.15.0] - 2026-06-24

### Added
- Tool mới `get_global_section` trả về cây phần tử dạng compact của một global section (Header/Footer/block), liệt kê id, type, text, class, binding và event của từng phần tử với số token ít hơn 3–5 lần so với JSON thô; truyền `raw=true` để lấy toàn bộ cây qua large-result cache.
- Tool mới `search_global_section_elements` tìm kiếm và lọc các phần tử bên trong một global section theo type, id substring, custom class, nội dung text, hoặc sự hiện diện của binding/event, mà không cần tải toàn bộ cây phần tử.
- Tool mới `get_global_section_element` trả về toàn bộ chi tiết (style, config, specials, events, bindings, responsive bp1..bp4, children ids) của một phần tử đơn lẻ bên trong một global section.
- Tool mới `create_global_section` tạo một global section tái sử dụng (Header, Footer hoặc block dùng chung) thông qua pipeline `/save` của builder và đồng thời nhúng cùng một section node vào page source của các trang để nó render xuyên suốt toàn site; hỗ trợ `dry_run=true` (mặc định) để xem trước các trang sẽ thay đổi trước khi thực hiện.
- Tool mới `delete_global_section` xóa bản ghi global section và loại bỏ node của nó khỏi page source của mọi trang trong một lần lưu duy nhất; hỗ trợ `dry_run=true` (mặc định) để xem trước các trang bị ảnh hưởng.
- Tool mới `read_cached_result` đọc từng phần (phân trang) của một kết quả lớn được lưu trong session cache bởi một tool khác, cho phép truy cập tuần tự các payload quá lớn để trả về trong một lần gọi tool.
- Tool mới `list_cached_results` liệt kê tất cả kết quả lớn hiện đang được lưu trong session cache, hiển thị cache_id, nhãn, kích thước tính bằng ký tự và thời gian tồn tại.

### Changed
- `list_global_sections` nay trả về bản tóm tắt gọn nhẹ (id, slot, số phần tử, histogram type, custom class, ~1 KB) thay vì toàn bộ cây JSON nhiều megabyte, tránh tràn token trên các site thực; dùng `get_global_section` để xem chi tiết cây phần tử của một section cụ thể.

## [1.14.0] - 2026-06-24

### Added
- Tool mới `list_events` trả về danh mục sự kiện tương tác đầy đủ: 9 trigger (click, hover, submit, success, ...) và 38 action (open_page, scroll_to, toggle, open_popup, add_to_cart, buy_now, phone_call, open_link, ...) kèm theo các trường bổ sung chính xác mà mỗi action yêu cầu; truyền sự kiện vào `new_element` hoặc `new_section` qua `opts.events`.
- Tool mới `list_bindings` trả về danh mục data binding đầy đủ: 14 dataset (product, cart_item, order, order_item, post, category, customer, customer_address, ...) với tên trường `target` chính xác, loại trang `type` mà mỗi dataset yêu cầu, và cách các phần tử con trong repeater (grid-product, cart-items, post-list, ...) tự động resolve binding theo từng item; truyền binding vào `new_element` qua `opts.bindings`.

### Changed
- `new_element` và `new_section` nay tự động gắn và chuẩn hóa `opts.bindings` và `opts.events` lên node được trả về, tự động sinh giá trị `id` hợp lệ và suy ra `name`/`eventName` — người dùng không còn cần tự đặt id bằng tay.
- `validate_page` nay kiểm tra mảng `events` và `bindings` của từng node dựa trên danh mục chuẩn, báo cảnh báo khi gặp trigger không xác định, action không xác định, thiếu các trường bắt buộc của action, target sự kiện nội bộ bị dangling (`toggle_id`, `scroll_to_id`, `change_tab_id`, `target_id`) và binding target không được nhận ra.
- `get_build_guide` nay bổ sung mục Events đầy đủ với tài liệu về trigger, các action phổ biến cùng trường bắt buộc và ví dụ code dùng `add_to_cart`; phần bindings được mở rộng với các quy tắc ngữ cảnh repeater (cách `grid-product → product`, `cart-items → cart_item` và `post-list → post` resolve dữ liệu theo từng item).
- `get_element` nay bổ sung gợi ý gọi `list_events` và `list_bindings` cùng với các gợi ý layout hiện có.

## [1.13.0] - 2026-06-24

### Added
- Tool mới `restore_file_version` khôi phục CMS file về một phiên bản đã lưu chỉ trong một bước: đọc nội dung phiên bản được chọn (qua `get_file_versions`) rồi ghi lại bằng `update_cms_file`; bỏ qua `version_id` để khôi phục về snapshot gần nhất, hoàn thiện vòng lặp versioning save/list/restore.

### Changed
- Mô tả của `get_file_versions` nay đề cập đến `restore_file_version` như một lựa chọn thực hiện trong một bước, thay thế cho cách thủ công truyền nội dung đã lưu vào `update_cms_file` hoặc `update_http_function`.

## [1.12.1] - 2026-06-24

### Fixed
- `save_file_version` và `get_file_versions` đều gửi tham số dưới key `cms_file_id`, trong khi backend đọc `file_id`; các phiên bản được lưu mà không liên kết với file nào và lịch sử version luôn trả về rỗng.

### Changed
- Mô tả của `get_file_versions` nay ghi rõ rằng mỗi version trả về bao gồm toàn bộ nội dung đã lưu, đồng thời hướng dẫn cách khôi phục phiên bản cũ bằng cách truyền nội dung đó vào `update_http_function` (với file HTTP function) hoặc `update_cms_file`.

## [1.12.0] - 2026-06-24

### Added
- Tool mới `update_product` cập nhật `name`, `description`, `images`, `category_ids`, cờ `is_published` hoặc `variations` (giá/tồn kho/SKU theo từng biến thể) của sản phẩm hiện có; chỉ cần truyền các trường cần thay đổi cùng với `product_id`.
- Tool mới `set_product_published` phát hành hoặc ẩn một hoặc nhiều sản phẩm theo `product_ids` trong một lần gọi duy nhất, không cần thực hiện `update_product` đầy đủ.
- Tool mới `delete_product` xoá một hoặc nhiều sản phẩm theo `product_ids`.
- Tool mới `update_product_category` cập nhật `name`, `image`, `description` hoặc trạng thái hiển thị (cờ `hidden`) của danh mục sản phẩm theo `id`.
- Tool mới `delete_product_category` xoá một hoặc nhiều danh mục sản phẩm theo `ids`.

## [1.11.1] - 2026-06-24

### Fixed
- `create_site_from_template` nay gọi đúng API `import_store_to_theme` thay vì endpoint nhân bản site thông thường, giúp clone đầy đủ các trang, global section, giỏ hàng, popup, style và font của template vào site mới.

### Changed
- `create_site_from_template` nay chỉ nhận `theme_id` làm định danh template duy nhất; tham số `template_site_id` đã bị xoá — truyền thẳng `theme_id` trả về từ `semantic_search_themes` hoặc `list_template_themes`.
- Kết quả của `semantic_search_themes` và `list_template_themes` không còn trả về trường `template_site_id` vốn chỉ được dùng để truyền vào tham số đã xoá.

## [1.11.0] - 2026-06-24

### Added
- Tool mới `create_site_from_template` nhân bản một template marketplace (toàn bộ trang, page-source và cài đặt) thành một site mới thuộc tài khoản hiện tại, tự động chuyển sang site đó và trả về preview URL; nhận `theme_id` (từ `semantic_search_themes` / `list_template_themes`) hoặc `template_site_id` trực tiếp, cùng `slug` tùy chọn và cờ `switch_to` (mặc định `true`).
- Kết quả của `semantic_search_themes` và `list_template_themes` nay bổ sung trường `template_site_id` chứa id site nguồn của template, và response nay có thêm trường `hint` cấp cao hướng dẫn agent gọi `create_site_from_template` sau khi chọn được theme.

## [1.10.0] - 2026-06-24

### Added
- Tool mới `scaffold_store_pages` tạo các trang storefront tiêu chuẩn (Category, Product, Cart, Checkout, Thank-you) để các liên kết điều hướng không bị 404; tuỳ chọn `include_member` và `include_blog` bổ sung thêm các trang login/register/profile và blog/post; các trang đã tồn tại sẽ bị bỏ qua; `dry_run=true` (mặc định) xem trước những gì sẽ được tạo mà không thực hiện thay đổi nào.

### Changed
- Các section được tạo bởi `new_section` nay nhận padding dọc mặc định (56 px trên và dưới) và các phần tử con xếp chồng có `rowGap` mặc định 16 px để bố cục thoáng hơn thay vì các phần tử bị dồn sát nhau.
- `get_build_guide` nay bổ sung một chương trình hướng dẫn "Make it look DESIGNED" bao gồm: thêm padding và màu nền xen kẽ cho section, nhịp điệu khoảng cách, phân cấp typography, yêu cầu bắt buộc đặt màu cho button (`background` và `color` phải được khai báo rõ ràng), bố cục hero với hình nền, các config key cho card product-grid (`cardBorderRadius`, `cardBoxShadow`, `productNameColor`, `productPriceColor`) và cách dùng màu accent nhất quán qua biến theme `var(--color_NN)`.

## [1.9.0] - 2026-06-24

### Added
- `search_images` nay nhận thêm tham số `upload` (mặc định `true`) để tự động tải từng kết quả Pexels lên WebCake CDN và bổ sung trường `cdn_url` vào mỗi ảnh, sẵn sàng dùng trực tiếp trong `runtime.config.src` hoặc ảnh sản phẩm; truyền `upload:false` để chỉ duyệt URL Pexels thuần mà không tải lên.
- Upload ảnh lên CDN nay được cache theo từng site, giúp việc tải cùng một URL hoặc đường dẫn file lần thứ hai trả về URL CDN đã lưu ngay lập tức; trong chế độ `serve`, cache được lưu trên Redis (dùng chung giữa các instance, tồn tại qua các lần redeploy), với cơ chế tự động fallback về file JSON cục bộ trong chế độ stdio/npx.

### Changed
- `search_images` nay mặc định tải kết quả lên WebCake CDN vì storefront chỉ cho phép hiển thị ảnh từ các domain được whitelist và URL Pexels thuần sẽ không render trên trang; response nay gồm trường `uploaded_to_cdn` và trường `note` hướng dẫn URL nào nên dùng.
- `get_build_guide` nay ghi rõ rằng `runtime.config.src` của các element ảnh phải là URL WebCake CDN, vì URL từ Pexels hoặc nguồn ngoài khác không nằm trong danh sách whitelist và sẽ không hiển thị trên storefront.

## [1.8.0] - 2026-06-23

### Added
- Tool mới `list_automations` trả về `id`, `name`, `status` và thông tin trigger của từng automation, giúp agent tìm được `automation_id` cần truyền vào `send_mail` hoặc vào `sendMail` bên trong HTTP function.
- Tool mới `create_automation` tạo một automation cho site với `name`, `status` và `rule` (map gồm trigger + actions), đồng thời tự động cài đặt ứng dụng Automation nếu chưa có trên site.
- Tool mới `update_automation` cập nhật bất kỳ tổ hợp nào trong các trường `name`, `description`, `status` hoặc `rule` của một automation theo `id`.
- Tool mới `delete_automation` xoá một hoặc nhiều automation theo danh sách `id`.
- Tool mới `install_app` đăng ký một ứng dụng theo tên (ví dụ `automation`, `send_email`, `cms`) lên site hiện tại và có tính idempotent — trả về ngay nếu ứng dụng đó đã được cài.

### Changed
- `send_mail` nay sử dụng đúng contract `{ automation_id, data }`; các tham số cũ `to` / `subject` / `body` được thay bằng `automation_id` (UUID lấy từ `list_automations`) và đối tượng `data` truyền vào template email.
- `list_apps` nay trả về danh sách `apps` đã chuẩn hoá, bao gồm trường `type_name` dạng chuỗi bên cạnh mã số `type`, kèm thêm bản đồ tham chiếu `app_types` trong response.
- `get_app` nay chấp nhận kiểu ứng dụng dưới dạng mã số hoặc chuỗi tên (ví dụ `"automation"`).
- Hướng dẫn HTTP function nhúng trong response của `get_http_function` và `get_site_custom_code` được mở rộng đáng kể: hình dạng đầy đủ của đối số `request` được tài liệu hoá, mỗi module `@webcake/*` nay hiển thị chính xác endpoint backend và các trường chấp nhận, các global và giới hạn của sandbox được liệt kê, và một ví dụ function đầy đủ từ đầu đến cuối được bổ sung.

## [1.7.0] - 2026-06-23

### Changed
- Trang web guide (phục vụ qua lệnh `serve`) được viết lại để làm nổi bật việc xây dựng toàn bộ cửa hàng: hero, meta description, thư viện "Bạn dựng được gì", ví dụ prompt và mô tả nhóm công cụ sản phẩm giờ đây nhấn mạnh việc tạo sản phẩm, danh mục, trang bán hàng và bài viết có ảnh — thay thế nội dung trước đây chỉ tập trung vào tạo một trang đơn lẻ.
- Giao diện nền của web guide được chuyển sang bảng màu teal/neutral (thay thế tím/lavender), dark mode được làm đậm hơn, body nay dùng gradient dọc tinh tế, bổ sung lớp lưới aurora teal, texture lưới mờ và blob hoạt hình thứ ba để tăng chiều sâu thị giác.

## [1.6.0] - 2026-06-23

### Added
- `get_element` nay trả về trường `attributes` chứa tài liệu tham chiếu theo từng loại element, bao gồm các key có ý nghĩa của `specials`, `config`, `events` và `bindings` — được thu thập từ 329 trang thực đã publish, giá trị mặc định của factory và các trait component của builder — giúp agent biết chính xác cần đặt key nào trước khi tạo hoặc chỉnh sửa một element.

## [1.5.1] - 2026-06-23

### Fixed
- `build_page` nay truyền `source` trang đã hoàn thiện vào lời gọi `create_page` ban đầu (bắt buộc bởi backend), sau đó đặt `slug` và `is_homepage` qua một lời gọi `update_page` tiếp theo; bước `updatePageSource` riêng biệt bị lỗi trước đây đã được loại bỏ.
- `create_product` nay luôn gửi `categories` và `ribbons` dưới dạng mảng, tránh lỗi 500 từ backend khi một trong hai trường là nil; id sản phẩm mới nay được phân tích chính xác từ `res.product.id`.
- `publish_site` nay lấy cài đặt site hiện tại trước khi publish và gửi chúng dưới dạng chuỗi JSON, tránh lỗi 422/500 từng làm mất toàn bộ settings (vô hiệu hoá `use_store`, `use_blog` và các flag tương tự) sau mỗi lần publish.

## [1.5.0] - 2026-06-23

### Added
- Tool mới `create_product` tạo sản phẩm cho storefront (đơn giản với tên + giá, hoặc nâng cao với `attributes` và `variations` theo từng SKU); nhận URL ảnh đã lưu trữ và `category_ids` để các binding `grid-product` / `slider-product` có hàng hoá thực để hiển thị.
- Tool mới `create_product_category` tạo danh mục sản phẩm và trả về `category_id` mới để truyền vào `create_product`.
- Tool mới `create_blog_category` tạo danh mục bài viết/blog và trả về `category_id` mới để truyền vào `create_article`.

### Changed
- `create_article` được viết lại để sử dụng command pipeline của dashboard: `category_ids` (mảng) thay thế `category_id`, các tham số `slug` / `tags` / `is_hidden` bị xoá, tất cả trường ngoài `name` là tuỳ chọn, và backend tự sinh id cùng slug cho bài viết.
- Hướng dẫn server nay ghi lại luồng khuyến nghị để điền dữ liệu cho một site mới: `create_site` → `create_product_category` / `create_blog_category` → `create_product` / `create_article` → `build_page` → `publish_site`.

## [1.4.0] - 2026-06-23

### Changed
- Trình hướng dẫn tương tác của lệnh `install` nay hiển thị các lựa chọn được đánh số kèm màu ANSI và thông báo tóm tắt sau khi hoàn tất.
- Lệnh `install` nay hỗ trợ 11 IDE và môi trường agent (tăng từ 5), bổ sung Codex (định dạng TOML), Antigravity, Gemini CLI, Cline, Kiro và OpenCode bên cạnh các IDE hiện có là Claude Desktop, Claude Code, Cursor, Windsurf và VS Code; Claude Code được cấu hình qua `claude mcp add` khi CLI khả dụng; lệnh `uninstall` xóa entry server khỏi cả 11 config.
- Trang thành công hiển thị sau khi `login` hoàn tất được thiết kế lại với thẻ gradient, dấu tích có hiệu ứng động và hỗ trợ dark mode; trên macOS, CLI tự động đưa terminal hoặc IDE đang chạy lệnh trở lại foreground sau khi nhận được token.

### Fixed
- Trên Windows, lệnh `login` nay mở URL xác thực qua `cmd /c start` với cờ truyền tham số nguyên văn, tránh ký tự `&` trong `&state=` bị shell hiểu nhầm là phân tách lệnh.
- Callback server của lệnh `login` nay bỏ qua các yêu cầu đến đường dẫn khác `/callback` (như favicon) để chúng không vô tình ngắt luồng đăng nhập, đồng thời đóng các kết nối keep-alive đang mở khi tắt server để CLI thoát ngay lập tức thay vì bị treo.

## [1.3.0] - 2026-06-23

### Added
- Tool mới `create_site` tạo một site storefront hoàn toàn mới cho tài khoản hiện tại (kèm sản phẩm, danh mục và blog mẫu), tự động chuyển sang site vừa tạo (theo mặc định) và trả về preview URL; lỗi vượt hạn mức tài khoản miễn phí (giới hạn 4 site) được báo rõ ràng.

### Changed
- Các section được tạo bởi `new_section` nay sử dụng lưới 3 cột căn giữa của builder (lề co giãn · cột nội dung tối đa 1300px · lề co giãn), đúng với mô hình layout của builderx_spa; các phần tử con được đặt vào cột giữa (`columnStart:2`, `columnEnd:3`) thay vì bố cục một cột như trước đây.
- `get_build_guide` nay ghi lại đúng tên key breakpoint (`bp1`..`bp4`, thay cho các alias cũ `tablet` và `laptop`), mô hình lưới section 3 cột căn giữa, tên trường binding dữ liệu cụ thể (`product::product_price`, `cart_item::cart_item_price`, `order_item::product_name`, v.v.), cú pháp biến màu theme (`var(--color_NN)`), và quá trình tự động mở rộng `runtime` thành các key breakpoint mà `build_page` và `add_section` thực hiện khi lưu.

### Fixed
- `build_page` và `add_section` nay mở rộng `runtime.{style,config}` của mỗi node thành bốn key per-breakpoint (`bp1`, `bp2`, `bp3`, `bp4`) mà storefront renderer đọc, trước khi lưu trang; trước đây, các node chỉ được lưu với key `runtime` sẽ không có bất kỳ style nào vì renderer không có fallback về `runtime`.

## [1.2.0] - 2026-06-23

### Added
- `upload_images` thay thế `upload_image` với khả năng xử lý hàng loạt (1–20 nguồn mỗi lần gọi), tải song song, và chế độ `dry_run` cho phép xem trước những gì sẽ được xử lý mà không thực sự tải lên.
- `upload_images` chấp nhận đường dẫn file cục bộ (tuyệt đối, `~/`, `file://`) trong chế độ stdio, giúp người dùng tải ảnh trực tiếp từ máy của mình lên CDN của site.
- `build_page` nay nhận tham số `type` dạng enum (`main`, `store`, `member`, `blog`, `custom`, `error`, `maintain`) và tự động bật flag dữ liệu site tương ứng (`use_store`, `use_member`, `use_blog`, `use_error`, `use_maintain`) trước khi tạo trang, giúp các binding dữ liệu sản phẩm, khách hàng và blog hoạt động ngay từ lần tải đầu tiên.
- `get_build_guide` nay bổ sung mục "Page types & data sources" ghi lại enum loại trang, giá trị số `PAGE_TYPE`, flag dữ liệu cần bật, và tên binding cho từng loại trang đặc biệt.

### Changed
- Tham số `type` của `build_page` nay là enum có kiểu rõ ràng thay vì chuỗi tự do; phản hồi dry-run bổ sung các trường `page_type_num` và `will_enable_feature`, còn phản hồi thành công bổ sung `page_type` và `data_source`.
- Các gợi ý trong `ingest_html` và `ingest_url` đã được cập nhật từ `upload_image` sang `upload_images`.
- `set_image_alts` không còn tự động cache alt text được tạo ra giữa các lần chạy; trường `cached_alt` đã bị xóa khỏi kết quả của `list_image_alts`.

### Removed
- `upload_image` (số ít) đã được thay thế bởi tool hàng loạt `upload_images`.
- Các tool `get_cached_image_alts`, `save_image_alts_cache`, `list_image_alts_cache`, `sync_image_alts_to_mongo` và `sync_image_alts_from_mongo` đã bị xóa cùng với bộ nhớ cache alt ảnh cục bộ và lớp đồng bộ MongoDB.

## [1.1.4] - 2026-06-23

### Added
- Trang landing của lệnh `serve` nay có thêm mục "Có gì mới" hiển thị timeline lịch sử phiên bản được tải từ file `changelog.json` sinh ra lúc build (từ CHANGELOG.md và CHANGELOG.vi.md), phiên bản hiện tại được hiển thị dạng pill badge trên hero bar, và bổ sung liên kết điều hướng đến mục này trong thanh nav của trang.

## [1.1.3] - 2026-06-23

### Changed
- Trình hướng dẫn tương tác của lệnh `install` nay chạy theo 3 bước: chọn môi trường (`prod` / `staging` / `local`), xác thực, rồi cấu hình IDE.
- Trong bước xác thực khi chạy `install`, người dùng có thể chọn đăng nhập qua trình duyệt (được đề xuất — thông tin đăng nhập lưu vào file config cục bộ, không ghi vào khối biến môi trường của IDE) hoặc dán token + session ID thủ công như trước.
- Trang landing của lệnh `serve`, mục "Cách ②", nay hướng người dùng đến `webcake.io/mcp-remote-store` để lấy link kết nối cá nhân đã gắn sẵn mã đăng nhập thay vì hiển thị URL endpoint MCP tĩnh, đồng thời bổ sung cảnh báo bảo mật rằng link cá nhân này chứa thông tin đăng nhập.

## [1.1.2] - 2026-06-23

### Fixed
- Server không còn bị crash khi khởi động trong môi trường container được build bằng `npm ci --ignore-scripts`; module SQLite native `better-sqlite3` đã được thay thế bằng lưu trữ file JSON thuần túy (`config.json` và `image-alt-cache.json`) trong thư mục `~/.webcake-storefront-mcp/`.

### Changed
- Trang landing của lệnh `serve` đã được đổi bảng màu từ violet/indigo sang xanh ngọc (`#108B67`).
- Trang landing không còn hiển thị các huy hiệu shields.io (version npm, lượt tải, license), và chân trang không còn liên kết tới npm hoặc endpoint `/health`.
- Mô tả của các tool `get_cached_image_alts`, `sync_image_alts_to_mongo` và `sync_image_alts_from_mongo` nay ghi "local cache" thay vì "local SQLite cache" để phản ánh đúng loại lưu trữ đã thay đổi.

## [1.1.1] - 2026-06-23

### Added
- Kho lưu trữ token OAuth của lệnh `serve` nay hỗ trợ tùy chọn sử dụng Postgres (qua `DATABASE_URL`) để lưu token bền vững qua các lần khởi động lại và chia sẻ trạng thái giữa nhiều instance sau load balancer, đồng thời hỗ trợ Redis (qua `REDIS_URL`) để cache tra cứu access-token; cả hai đều tùy chọn và server tự động dùng in-memory nếu không cấu hình.
- Trang landing tại `/` của lệnh `serve` nay hỗ trợ nội dung song ngữ (Tiếng Việt và Tiếng Anh) có thể chọn qua tham số `?lang=en`.

### Changed
- Trang landing tại `/` được thiết kế lại với nội dung đơn giản hóa dành cho người dùng không chuyên về kỹ thuật và bảng màu violet/indigo mới.

## [1.1.0] - 2026-06-23

### Added
- Chế độ `serve` (remote Streamable-HTTP) nay tích hợp sẵn một Authorization Server OAuth 2.1 đầy đủ tại các endpoint `/authorize`, `/token`, `/revoke`, `/register` và `/.well-known/oauth-authorization-server`, cho phép Claude Connectors Directory xác thực qua luồng đồng ý PKCE trên trình duyệt mà không cần chia sẻ thông tin đăng nhập trước.
- Lệnh `serve` nay phục vụ trang landing marketing tại `/` (HTML cho trình duyệt và các crawler đã biết, JSON cho client lập trình) cùng favicon tại `/favicon.svg` và `/favicon.ico`.
- Trang Privacy Policy tự host tại `/privacy` (cũng là `/privacy-policy`) và trang Terms of Service tại `/terms` (cũng là `/tos`), phù hợp để đăng ký vào Claude Connectors Directory.
- Endpoint `/health` được thêm vào chế độ `serve` (trả về JSON cho các probe kiểm tra uptime, trả về HTML landing cho trình duyệt).

### Changed
- Các request đến `/mcp` không có thông tin xác thực trong chế độ `serve` nay nhận phản hồi `401 WWW-Authenticate` theo mặc định, kích hoạt luồng OAuth trên các client hỗ trợ như claude.ai; đặt `WEBCAKE_OAUTH=0` để tắt cơ chế này và giữ lại hành vi xác thực qua header/query-param như trước.
- URI chuyển hướng OAuth nay được xây dựng dựa trên các header `X-Forwarded-Proto` và `X-Forwarded-Host` khi có mặt, cho phép hoạt động đúng khi triển khai sau một reverse proxy.

## [1.0.3] - 2026-06-23

### Added
- Thêm giấy phép MIT (Copyright vuluu2k) vào package.

### Fixed
- Server không còn thoát khi khởi động nếu `WEBCAKE_API_URL` chưa được đặt; URL API base mặc định là preset `prod` và có thể ghi đè bằng `WEBCAKE_API_URL` hoặc `WEBCAKE_ENV`.

## [1.0.2] - 2026-06-23

### Changed
- Lệnh `install` không còn hỏi Site ID nữa; thay vào đó hỏi Session ID (`WEBCAKE_SESSION_ID`), vì site hoạt động được chọn tại runtime thông qua `list_my_sites` và `switch_site`.
- `WEBCAKE_SITE_ID` không còn bắt buộc khi khởi động; ở lần tương tác đầu tiên, server hướng dẫn AI gọi `list_my_sites` và `switch_site` nếu chưa có site nào được chọn, và lựa chọn sẽ được lưu lại cho các phiên tiếp theo.

## [1.0.1] - 2026-06-23

### Added
- Thêm các môi trường đặt sẵn có tên (`local`, `staging`, `prod`) có thể chọn qua cờ `--env` hoặc biến `WEBCAKE_ENV`, mặc định là `prod` nên không cần đặt `WEBCAKE_API_URL` thủ công nữa.
- Thêm preset môi trường `staging` với endpoint `api.staging.storecake.io` / `staging.webcake.io`.
- `publish_site` nay trả về trường `preview_url`: domain tuỳ chỉnh của site nếu đã cấu hình, ngược lại là URL theo subdomain (prod) hoặc theo đường dẫn (local/staging) tương ứng với môi trường.
- `login` nay tự động lưu `wsid` (session ID) cùng với bearer token, giúp `WEBCAKE_SESSION_ID` được điền sẵn sau khi kết nối.

### Changed
- Lệnh `login` nay mở trang handoff `/mcp-storefront` thay vì `/mcp-connect`.
- Endpoint API production được cập nhật từ `api.storecake.io` thành `api.storefront.webcake.io`; URL app cập nhật từ `builder.webcake.io` thành `webcake.io`.

### Removed
- Các tool quản lý knowledge `sync_knowledge`, `list_knowledge`, `get_knowledge`, `create_knowledge`, `update_knowledge` và `delete_knowledge` đã bị xoá.
