# MILP Diet Studio — Dự án MAT2407 (Nhóm 11, HUS-VNU)

> **Tuyên bố phương pháp luận quan trọng:**
> - **Ứng dụng Web (`index.html`, `js/solver/heuristic.js`)** đóng vai trò **công cụ minh họa tương tác (Heuristic ước lượng)** chạy trực tiếp trên trình duyệt giúp người dùng thiết lập nhanh ràng buộc R1–R10, chọn biến gộp **Dị ứng nguyên liệu** (`diUngNguyenLieu`, gộp cả nguyên liệu dị ứng và món ăn không thích) và trực quan hóa thực đơn, giỏ hàng, tồn kho FEFO.
> - **Số liệu khoa học chính thức và chứng minh tối ưu toàn cục** xuất từ bộ giải **SciPy HiGHS MILP chạy offline** trong thư mục `python/` (`model.py` + `run_scenarios.py`), có ghi nhận đầy đủ cận dưới đối ngẫu `LB`, `Incumbent`, `MIP Gap`, `seed` và mã `commit` trong `js/data/benchmarks.json`.
> - **Quy tắc vô nghiệm & chống lách luật:** Mọi phương án vi phạm bất kỳ ràng buộc cứng R1–R10 nào đều bị loại bỏ tuyệt đối trong `js/solver/checks.js`. Khi tập ràng buộc vô nghiệm, cả Web và Python đều trả về thông điệp chuẩn **"Không dành cho người"** kèm chẩn đoán và nút khắc phục nhanh.

## Cấu trúc dự án

```text
milp_diet_web/
├── index.html                    # Giao diện tối giản 2 tab (Thiết lập & Thực đơn 7 ngày)
├── README.md                     # Nói rõ: web = minh họa; số liệu chuẩn = HiGHS offline
├── vendor/                       # Thư mục lưu tài nguyên tải sẵn để chạy offline
├── css/styles.css                # Bộ giao diện độc lập, chạy đẹp hoàn toàn không cần CDN
├── js/
│   ├── data/
│   │   ├── ingredients.js        # 28 nguyên liệu, ghi rõ ngày khảo sát giá và nguồn
│   │   ├── dishes.js             # 24 món cơ sở + 3 món nhóm phụ G_phụ
│   │   └── benchmarks.json       # Xuất từ Python (đã gộp cận), kèm commit và seed
│   ├── model/
│   │   ├── state.js              # State (gồm biến gộp diUngNguyenLieu), validate
│   │   ├── schedules.js          # Sinh 64 lịch (z_1=1), lọc động theo min L thực tế
│   │   └── dimensions.js         # Tính quy mô biến MILP động từ dữ liệu, không hard-code
│   ├── solver/
│   │   ├── heuristic.js          # Bộ giải "Heuristic ước lượng" có tìm kiếm cục bộ toàn tuần
│   │   ├── evaluate.js           # Tính chi phí, tồn kho FEFO, cấp đông & thể tích R4
│   │   └── checks.js             # Kiểm tra R1–R10 như ràng buộc cứng; vi phạm thì loại ngay
│   ├── ui/
│   │   ├── controls.js           # Điều khiển 2 tab & bộ chọn gộp Dị ứng nguyên liệu
│   │   ├── results.js            # Hiển thị KPI, thực đơn 7 ngày, giỏ hàng, tồn kho & "Không dành cho người"
│   │   └── charts.js             # Mô-đun đối chiếu phụ trợ (giữ cấu trúc mở rộng)
│   └── tests/
│       └── anti_loophole_tests.js # 10 bài kiểm thử chống lách luật (chạy trên Console hoặc Node.js)
├── python/                       # Nguồn số liệu chính thức (SciPy HiGHS)
│   ├── model.py                  # Mô hình Multi-period MILP (R1–R10), hỗ trợ di_ung_nguyen_lieu
│   ├── run_scenarios.py          # Quét 64 lịch, gộp cận → xuất js/data/benchmarks.json
│   └── test_model.py             # Bộ kiểm thử đơn vị (unittest) chống lách luật
└── docs/RESULTS.md               # Tổng hợp kết quả thực nghiệm & đối chiếu
```

## Hướng dẫn chạy

### 1. Chạy ứng dụng Web (chạy trực tiếp hoặc qua HTTP cục bộ)
`css/styles.css` được thiết kế độc lập hoàn toàn (không phụ thuộc Tailwind CDN hay Chart.js), nên bạn có thể mở trực tiếp `index.html` hoặc chạy máy chủ cục bộ:
```bash
python3 -m http.server 8000
# Truy cập: http://localhost:8000
```
Mở Console của trình duyệt (F12) để xem kết quả 10 bài kiểm thử chống lách luật tự động hoặc gọi lại bất cứ lúc nào bằng lệnh:
```js
runAntiLoopholeTests()
```

### 2. Chạy bộ giải MILP chính thức & kiểm thử đơn vị (SciPy HiGHS offline)
```bash
python3 -m unittest discover -s python -p "test_*.py" -v
python3 python/run_scenarios.py
```
