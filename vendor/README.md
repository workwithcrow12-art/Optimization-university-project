# Thư mục `vendor/` — Tài nguyên chạy Offline (MAT2407 · Nhóm 11)

Ứng dụng Web `index.html` hiện sử dụng bộ giao diện độc lập trong `css/styles.css` và font chữ hệ thống dự phòng (fallback), vì vậy **chạy đầy đủ tính năng hoàn toàn offline ngay cả khi thư mục `vendor/` trống**.

Nếu muốn bổ sung các thư viện tùy chọn chạy cục bộ (phục vụ mở rộng biểu đồ hoặc font offline), tải và đặt vào thư mục này:
- `fonts/` — Tệp `.woff2` của `Lora`, `Be Vietnam Pro`, `JetBrains Mono` (tùy chọn).
- `chart.umd.min.js` — Chart.js v4 (tùy chọn, dùng nếu kích hoạt lại `js/ui/charts.js`).
- `lucide.min.js` — Lucide icons (tùy chọn).
