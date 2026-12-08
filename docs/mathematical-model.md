# Mô hình Toán học Multi-period MILP — MILP Diet Studio (MAT2407)

Tài liệu này tóm tắt cấu trúc mô hình **Quy hoạch tuyến tính nguyên hỗn hợp đa thời đoạn (Multi-period MILP)** cho bài toán lập thực đơn và kế hoạch đi chợ 7 ngày của sinh viên ở trọ (Nhóm 06 — MAT2407, HUS-VNU).

## 1. Tập chỉ số & Dữ liệu

- **Thời đoạn (`T`)**: 7 ngày trong tuần (`t = 1..7`, Thứ Hai cố định `z_1 = 1`).
- **Nguyên liệu (`I`)**: 28 nguyên liệu thuộc 4 nhóm (*Tinh bột & đồ khô*, *Đạm*, *Rau củ tươi*, *Sữa, quả, gia vị*), chia thành 3 nhóm bảo quản: `long` (dài hạn), `perish` (tươi dễ hỏng), `freeze` (có thể cấp đông).
- **Món ăn (`D`)**: 24 món cơ sở thuộc 4 nhóm bắt buộc (`G_sáng`: 6, `G_tinhbot`: 3, `G_mặn`: 8, `G_rau`: 7) và 3 món thuộc nhóm phụ tùy chọn (`G_phụ`).
- **Chỉ tiêu dinh dưỡng (`K`)**: 5 chỉ tiêu theo chuẩn Viện Dinh dưỡng (2016): Năng lượng (`kcal`), Chất đạm (`g`), Chất béo (`g`), Tinh bột (`g`), Chất xơ (`g`).

## 2. Biến quyết định chính

- `z_t ∈ {0, 1}`: Biến nhị phân quyết định có đi chợ ở ngày `t` hay không (`z_1 = 1`).
- `y_{i,t} ∈ ℤ_{\ge 0}`: Số gói bán lẻ của nguyên liệu `i` mua tại ngày `t` (khối lượng mỗi gói `w_i`, giá `c_i`, thể tích `v_i`).
- `X_{d,t} ∈ {0, 1}` (hoặc nguyên không âm cho món `allowDouble` như *Cơm trắng*): Biến chọn món `d` trong ngày `t`.
- `q_{i,t,s} \ge 0`: Tồn kho ngăn mát theo độ tuổi `s` (cơ chế FEFO — hết hạn trước dùng trước).
- `q^{freeze}_{i,t} \ge 0`: Tồn kho ngăn đá (áp dụng cho nguyên liệu `type = 'freeze'` khi bật cấp đông `V_freeze > 0`).
- `e_{i,t} \ge 0`: Lượng thực phẩm hết hạn bị loại bỏ cuối ngày `t`.

## 3. Hàm mục tiêu

```text
min Z = Z_cash - Salvage + Penalty
```

Trong đó:
- `Z_cash = Σ_{t,i} (c_i · priceMult · y_{i,t}) + F_trip · Σ_t z_t`: Tổng tiền mặt thực chi trong tuần (tiền mua gói bán lẻ + phí cố định đi chợ).
- `Salvage = α · Σ_{i ∈ long} (c_i · priceMult / w_i) · q_{i,7}`: Giá trị thu hồi đồ khô còn tồn cuối Chủ nhật (`α ∈ [0, 1]`).
- `Penalty = Σ_{t,i} (p_i / 100) · e_{i,t}`: Chi phí phạt thực phẩm tươi hết hạn (`p_i` kVND / 100g).

## 4. Hệ thống ràng buộc (R1 – R10)

| Ký hiệu | Nội dung ràng buộc |
| :--- | :--- |
| **R1** | Lịch đi chợ: `z_1 = 1`, khóa `z_t = 0` vào các ngày bận; chỉ được mua `y_{i,t} > 0` khi `z_t = 1`. |
| **R2** | Cân bằng tồn kho & rời rạc hóa gói bán lẻ `w_i`: lượng tiêu thụ ngày `t` phụ thuộc `S · Σ_d recipe_{d,i} · X_{d,t}`. |
| **R3** | Hạn sử dụng `L_i` (chuẩn `usda` hoặc `baseline`), tồn kho theo tuổi FEFO và chuyển phần dư sang ngăn đá `I_freeze`. |
| **R4** | Giới hạn dung tích tủ lạnh ngăn mát (`≤ V_max`, kiểm tra tại đỉnh đầu ngày hoặc cuối ngày) và ngăn đá (`≤ V_freeze`). |
| **R5** | Định mức dinh dưỡng hai đầu mỗi ngày: `N_k^{min} ≤ Nut_{k,t} ≤ N_k^{max}` (Nam/Nữ 20–29 tuổi). |
| **R6** | Cấu trúc bữa ăn Việt Nam mỗi ngày theo số món nhóm `G_sáng`, `G_tinhbot`, `G_mặn`, `G_rau` và nhóm phụ `G_phụ`. |
| **R7** | Giãn cách lặp món `Δ_d`: mỗi món (trừ `allowDouble`) không lặp lại trong vòng `Δ_d` ngày liên tiếp. |
| **R8** | Trần ngân sách tiền mặt tuần (tùy chọn): `Z_cash ≤ B_max`. |
| **R9** | Giới hạn số chuyến đi chợ tối đa trong tuần: `Σ_t z_t ≤ K_max`. |
| **R10** | Cá nhân hóa: thời gian nấu `cookTime ≤ maxCookTime` và loại bỏ toàn bộ món chứa nguyên liệu dị ứng. |

## 5. Kết quả đối chiếu SciPy HiGHS (Báo cáo MAT2407)

| Kịch bản | Cận dưới LB (kVND) | Nghiệm Incumbent (kVND) |
| :--- | ---: | ---: |
| KB1: Cơ sở | 637.99 | 1041.25 |
| KB2: Hằng ngày | 731.13 | 1053.25 |
| KB3: Giá +20% | 803.33 | 1198.25 |
| KB4: Tủ 10L | 628.10 | 1041.25 |
| Mẫu 1001001 | 951.13 | 970.50 |
| Ở ghép 2 người (÷2) | 490.56 | 557.50 |
| Dị ứng / ≤20p / Bận | 848.67 | 937.00 |

> **Phát hiện cấu trúc chất xơ:** Trên danh mục 24 món cơ sở (khi tắt `G_phụ` và giữ `Δ_d ≥ 1`), cận dưới chất xơ khả thi tối đa là **15,23 g/ngày (Nam)** và **13,30 g/ngày (Nữ)**. Bật nhóm phụ `G_phụ` cho phép đạt mức `≥ 18 g/ngày`.
