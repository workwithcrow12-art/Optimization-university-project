# MILP Diet Studio — Dự án MAT2407 (Nhóm 06, HUS-VNU)

Ứng dụng web tương tác cho bài toán **Quy hoạch tuyến tính nguyên hỗn hợp đa thời đoạn (Multi-period MILP)** tối ưu hóa thực đơn và kế hoạch đi chợ 7 ngày cho sinh viên ở trọ.

## Tính năng chính

- **Nhập trực tiếp ràng buộc R1–R10**: Số sinh viên ở ghép (`S`), phí cố định đi chợ (`F_trip`), hệ số thu hồi đồ khô (`α`), phạt thực phẩm hết hạn (`p_i`), biến động giá (`priceMult`), lịch đi chợ & ngày bận (`z_t`, `K_max`), thể tích ngăn mát/ngăn đá (`V_max`, `V_freeze`), chuẩn hạn sử dụng (`USDA` / `Baseline`), định mức dinh dưỡng 2 đầu (`Viện DD 2016`), cấu trúc bữa ăn & giãn cách lặp món (`Δ_d`), ngân sách tuần (`B_max`), dị ứng & thời gian nấu.
- **8 kịch bản mẫu tích hợp**: `KB1: Cơ sở`, `KB2: Đi chợ hằng ngày`, `KB3: Giá +20%`, `KB4: Tủ lạnh 10L`, `Ở ghép 2 người`, `Nữ SV (20–29t)`, `Dị ứng tôm · ≤20p · Bận T3/5/7`, và `Nâng cấp đầy đủ (α + Đá + G_phụ)`.
- **Mô phỏng FEFO & cấp đông tuyến tính**: Tự động phân bổ tồn kho theo độ tuổi hạn sử dụng, chuyển đồ tươi phù hợp sang ngăn đá khi cần, tính giá trị thu hồi cuối tuần và cảnh báo nguyên nhân kèm nút sửa nhanh khi vô nghiệm.
- **Biểu đồ & Đối chiếu SciPy HiGHS**: Trực quan hóa cơ cấu chi phí, thể tích tủ lạnh theo ngày, mức đạt dinh dưỡng và so sánh khoảng `[LB, Incumbent]` cùng phân tích đối ngẫu LP.

## Cấu trúc thư mục

```text
milp_diet_web/
├── .github/
│   └── workflows/
│       └── ci.yml              # GitHub Actions chạy unit test tự động
├── assets/
│   └── favicon.svg             # Biểu tượng ứng dụng
├── css/
│   └── styles.css              # Kiểu dáng tùy chỉnh theo bảng màu HUS Academic Navy / Crimson / Teal
├── docs/
│   └── mathematical-model.md   # Mô hình toán học Multi-period MILP (R1–R10) & đối chiếu HiGHS
├── js/
│   ├── data.js                 # Bộ dữ liệu 28 nguyên liệu, 24 món cơ sở + 3 món G_phu & dữ liệu đối chiếu HiGHS
│   ├── solver.js               # Bộ sinh lịch đi chợ khả thi & mô phỏng tối ưu FEFO + cấp đông tuyến tính
│   └── app.js                  # Quản lý trạng thái, nhập số trực tiếp R1–R10, kịch bản mẫu & biểu đồ Chart.js
├── test/
│   └── solver.test.js          # Bộ kiểm thử đơn vị (node:test) cho dữ liệu, solver, invariants & DOM
├── index.html                  # Giao diện chính (3 tab: Nhập ràng buộc R1–R10, Thực đơn 7 ngày, Biểu đồ HiGHS)
├── package.json                # Cấu hình npm script chạy test (không phụ thuộc thư viện ngoài)
├── LICENSE                     # Giấy phép MIT
└── README.md                   # Tài liệu hướng dẫn
```

## Hướng dẫn chạy ứng dụng

Mở trực tiếp file `index.html` bằng trình duyệt (Chrome, Edge, Firefox) hoặc chạy máy chủ tĩnh:

```bash
python3 -m http.server 8000
```

Sau đó truy cập `http://localhost:8000`.

## Chạy kiểm thử (Unit Tests)

Yêu cầu Node.js >= 20:

```bash
npm test
# hoặc:
node --test test/solver.test.js
```

## Tài liệu mô hình toán học

Xem chi tiết công thức hàm mục tiêu, biến quyết định, ràng buộc R1–R10 và bảng đối chiếu SciPy HiGHS tại [docs/mathematical-model.md](docs/mathematical-model.md).

## Thông tin học phần & Giấy phép

- **Học phần:** MAT2407 — Tối ưu hóa (Nhóm 06)
- **Đơn vị:** Khoa Toán - Cơ - Tin học, Trường ĐHKHTN (HUS), ĐHQGHN
- **Giấy phép:** [MIT License](LICENSE)
