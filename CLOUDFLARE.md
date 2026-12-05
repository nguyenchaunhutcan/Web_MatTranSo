# Triển khai trên Cloudflare

Worker dùng ba binding. `ASSETS` phục vụ giao diện từ `dist/`, `DB` trỏ đến cơ sở dữ liệu D1 và `FILES` trỏ đến bucket R2.

## Chuẩn bị cấu hình

1. Cài Node.js 22.5 trở lên và chạy `npm ci`.
2. Sao chép `wrangler.example.jsonc` thành `wrangler.jsonc` nếu chưa có cấu hình trên máy.
3. Đăng nhập Wrangler bằng `npx wrangler login` và chọn tài khoản Cloudflare quản lý môi trường đích.
4. Điền tên Worker, tên và UUID của D1, cùng tên bucket R2 trong `wrangler.jsonc`. Giữ các tên binding `ASSETS`, `DB` và `FILES`.

Tạo D1 và R2 trên Cloudflare nếu đây là môi trường mới. Với hệ thống đang hoạt động, dùng lại các tài nguyên tương ứng của hệ thống đó. `wrangler.jsonc` được Git bỏ qua. Nếu quy trình triển khai dùng token, cấp token qua biến bí mật của môi trường triển khai.

## Khởi tạo và xuất bản

Áp dụng migration khi thiết lập D1 mới hoặc khi có migration mới cho môi trường đích.

```sh
npm run cloudflare:migrate:remote
npm run cloudflare:deploy
```

`cloudflare:deploy` chuẩn bị tài nguyên tĩnh trong `dist/` và xuất bản Worker. Người vận hành cấp tài khoản đầu tiên theo quy trình nội bộ. Nội dung vận hành được lưu trong D1 và R2.

## Phát triển trên máy

Làm theo [hướng dẫn trong README](README.md#chạy-trên-máy). Wrangler dùng dữ liệu cục bộ cho `cloudflare:migrate:local` và `cloudflare:dev`. UUID mẫu trong cấu hình dùng cho môi trường cục bộ và cần được thay bằng UUID của D1 đích trước khi xuất bản.
