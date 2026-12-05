<p align="center">
  <img src="assets/logo-mttq.png" width="84" alt="Biểu trưng Mặt trận Tổ quốc Việt Nam">
</p>
<h1 align="center">Mặt trận số Nhơn Ái</h1>
<p align="center">
  Cổng thông tin và quản trị nội dung của Ủy ban MTTQ Việt Nam xã Nhơn Ái, thành phố Cần Thơ.
</p>
<p align="center">
  <a href="https://mattranso.nhonai.workers.dev/">Website đang hoạt động</a>
  · <a href="#tính-năng">Tính năng</a>
  · <a href="#chạy-trên-máy">Chạy trên máy</a>
  · <a href="CLOUDFLARE.md">Triển khai</a>
</p>
<p align="center">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&amp;logo=javascript&amp;logoColor=161616">
  <img alt="Cloudflare Workers" src="https://img.shields.io/badge/Cloudflare-Workers-f48120?style=flat-square&amp;logo=cloudflare&amp;logoColor=white">
  <img alt="Lưu trữ với D1 và R2" src="https://img.shields.io/badge/L%C6%B0u%20tr%E1%BB%AF-D1%20%2B%20R2-8e1424?style=flat-square">
</p>
<p align="center">
  <a href="https://mattranso.nhonai.workers.dev/">
    <img src="docs/images/homepage.webp" width="100%" alt="Trang chủ Mặt trận số Nhơn Ái trên máy tính, với chuyên mục và bài viết mới nhất">
  </a>
</p>

## Tính năng

| Cổng thông tin | Trang quản trị |
| --- | --- |
| Theo dõi tin hoạt động, lọc theo chuyên mục và tìm bài viết. | Soạn bài, thêm ảnh, lưu nháp và xuất bản. |
| Xem lịch làm việc, tìm văn bản theo tên hoặc năm và đọc PDF ngay trên web. | Quản lý lịch làm việc, tài liệu đính kèm và thông tin nhân sự. |
| Tra cứu thông tin liên hệ và gửi ý kiến qua biểu mẫu được công bố. | Phân quyền quản trị viên và biên tập viên, cập nhật các liên kết công khai. |

## Giao diện

| Trang chủ trên điện thoại | Đăng nhập quản trị |
| --- | --- |
| <img src="docs/images/mobile.webp" width="225" alt="Danh sách tin mới trên giao diện dành cho điện thoại"> | <img src="docs/images/login.webp" width="540" alt="Màn hình đăng nhập quản trị với hai trường để trống"> |

Ảnh chụp từ website đang hoạt động.

## Kiến trúc

| Thành phần | Vai trò |
| --- | --- |
| HTML, CSS, JavaScript | Giao diện công khai và khu vực quản trị. |
| Cloudflare Workers | Phục vụ giao diện, API và xác thực phiên. |
| Cloudflare D1 | Lưu bài viết, tài liệu, lịch làm việc, nhân sự, tài khoản và cài đặt. |
| Cloudflare R2 | Lưu ảnh và tệp đính kèm. |
| PDF.js | Hiển thị tài liệu PDF trong trình duyệt. |

```text
index.html                Trang công khai
admin.html                Giao diện quản trị
assets/                   CSS, JavaScript, biểu trưng và trình xem PDF
cloudflare/worker.mjs     Worker phục vụ website và API
migrations/               Các phiên bản lược đồ D1
scripts/                  Chuẩn bị tài nguyên tĩnh cho Cloudflare
docs/images/              Ảnh minh họa cho README
wrangler.example.jsonc    Cấu hình mẫu của Wrangler
```

## Chạy trên máy

Yêu cầu **Node.js 22.5+**. Từ thư mục gốc của bản sao mới, chạy:

```powershell
npm.cmd ci
Copy-Item wrangler.example.jsonc wrangler.jsonc
npm.cmd run cloudflare:migrate:local
npm.cmd run cloudflare:dev
```

Trên macOS hoặc Linux, dùng `npm` thay cho `npm.cmd` và `cp wrangler.example.jsonc wrangler.jsonc` ở bước sao chép.

Mở [trang công khai](http://127.0.0.1:8787/) hoặc [màn hình đăng nhập](http://127.0.0.1:8787/quan-tri). D1 mới tạo chỉ có lược đồ và cài đặt khởi tạo. Người vận hành cấp tài khoản quản trị qua quy trình nội bộ.

## Triển khai và bảo mật

Xem [hướng dẫn Cloudflare](CLOUDFLARE.md) để kết nối Worker với D1 và R2. Cấu hình thực tế được lưu trong `wrangler.jsonc` trên máy người vận hành. Xem [chính sách bảo mật](SECURITY.md) để biết cách gửi báo cáo riêng tư.

PDF.js và phông chữ đi kèm có điều khoản riêng trong [thư mục thư viện](assets/vendor/).
